"""Local maintained-image graph. Downloads are public, pinned and verified."""

from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import tarfile
import time
import urllib.error
import urllib.request
import zipfile

from common import require
from release_contract import canonical, recipe_hash, DERIVED, UPSTREAM, PLATFORM

LABEL = "io.agentclash.platform-build-sha256"
PINNED_INPUTS = Path(__file__).resolve().parent / "pinned-inputs"
ROOT = Path(__file__).resolve().parents[1]
# Only aws-checks.yml sets this, for its own PR and main runs. A run from
# aws-release.yml (workflow_call) and the release build never set it, so a
# publication always builds every platform image from source.
PLATFORM_CACHE = "AGENTCLASH_PLATFORM_CACHE"


@contextmanager
def timed(phase):
    """Print the duration of a public, fixed phase name. No paths or values."""
    start = time.monotonic()
    try:
        yield
    finally:
        seconds = round(time.monotonic() - start)
        print("Image check phase: " + phase + " " + str(seconds) + "s", flush=True)


def normalize_context(context):
    # Git archives and private scratch files have different host modes.
    # Normalize public inputs so umask/checkout permissions cannot change
    # platform digests or make redistributed notices unreadable.
    for path in context.rglob("*"):
        require(not path.is_symlink(), "Unexpected build-context link")
        path.chmod(0o755 if path.is_dir() else 0o644)
        os.utime(path, (0, 0))


def platform_cache(build_hash):
    """Platform builds of an earlier check run with the same recipe, or None.

    The workflow keys the cache on the recipe files. The marker and the recipe
    label on each image also hold the recipe hash, and every image still goes
    through the full scan gate.
    """
    value = os.environ.get(PLATFORM_CACHE)
    if not value:
        return None
    path = Path(value).resolve()
    require(not path.is_relative_to(ROOT), "Platform cache must be outside Git")
    marker = path / "recipe.sha256"
    if path.exists() and not (marker.is_file() and marker.read_text() == build_hash):
        shutil.rmtree(path)
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    marker.write_text(build_hash)
    return path


def local_base(run, identity):
    # BuildKit parses a bare sha256 ID as a Docker Hub tag in FROM. Give the
    # already inspected bytes a local, content-named tag and verify the binding.
    require(
        re.fullmatch(r"sha256:[a-f0-9]{64}", identity), "Exact local base ID required"
    )
    reference = "agentclash-reviewed-base:" + identity.removeprefix("sha256:")
    run(["docker", "tag", identity, reference])
    require(inspect(run, reference)["Id"] == identity, "Local base binding mismatch")
    return reference


def fetch(entry, destination):
    require(
        entry["url"].startswith("https://")
        and re.fullmatch(r"[a-f0-9]{64}", entry["sha256"]),
        "Platform input must have an HTTPS URL and immutable SHA256",
    )
    urls = [entry["url"]]
    alpine = "https://dl-cdn.alpinelinux.org/alpine/"
    if entry["url"].startswith(alpine):
        # Listed by mirrors.alpinelinux.org. The exact version and reviewed
        # checksum remain mandatory when a CDN edge cannot serve the package.
        urls.append(
            "https://mirrors.edge.kernel.org/alpine/" + entry["url"][len(alpine) :]
        )
    content = None
    for url in urls:
        for attempt in range(3):
            try:
                request = urllib.request.Request(
                    url, headers={"User-Agent": "AgentClash-public-build-input/1"}
                )
                with urllib.request.urlopen(request, timeout=60) as response:
                    require(
                        response.url.startswith("https://"), "Insecure input redirect"
                    )
                    content = response.read()
                break
            except urllib.error.HTTPError as error:
                if error.code not in (403, 404, 429, 500, 502, 503, 504):
                    raise
                if error.code in (403, 404) or attempt == 2:
                    print(
                        "Public build input unavailable: HTTP " + str(error.code),
                        flush=True,
                    )
                    break
            except (urllib.error.URLError, TimeoutError):
                if attempt == 2:
                    break
            time.sleep(2**attempt)
        if content is not None:
            break
    if content is None:
        retained = PINNED_INPUTS / entry["sha256"]
        if retained.is_file():
            require(
                not retained.is_symlink()
                and retained.resolve().parent == PINNED_INPUTS.resolve(),
                "Retained public input must be a regular local file",
            )
            content = retained.read_bytes()
            print("Using retained pinned public input", flush=True)
    require(content is not None, "Pinned public build input unavailable")
    require(
        hashlib.sha256(content).hexdigest() == entry["sha256"], "Input hash mismatch"
    )
    destination.write_bytes(content)
    os.utime(destination, (0, 0))


def inspect(run, ref, expected_hash=None):
    value = json.loads(run(["docker", "image", "inspect", ref]))[0]
    require(
        value["Os"] == "linux" and value["Architecture"] == "amd64",
        "Platform image architecture mismatch",
    )
    require(re.fullmatch(r"sha256:[a-f0-9]{64}", value["Id"]), "Invalid image ID")
    if expected_hash:
        require(
            value["Config"].get("Labels", {}).get(LABEL) == expected_hash,
            "Platform image recipe mismatch",
        )
    return value


def require_pure_wheel(path):
    """Refuse a wheel that contains native code.

    The image scanner reads Python distribution metadata, but it does not name
    a native library that a wheel bundles. Native code must come from Alpine
    packages, which the OS scan matches against Alpine advisories.
    """
    path = Path(path)
    require(path.name.endswith("-py3-none-any.whl"), "PDF runtime wheels must be pure Python")
    native = (".so", ".pyd", ".dylib", ".dll", ".a", ".exe")
    with zipfile.ZipFile(path) as wheel:
        members = [name.lower() for name in wheel.namelist()]
    require(
        members and not any(name.endswith(native) or ".so." in name.rsplit("/", 1)[-1] for name in members),
        "PDF runtime wheels must not contain native code",
    )


def worker_runtime(root, directory, run, runtime_image):
    """Build the worker-only reader from verified, offline Python/native inputs."""
    root, directory = Path(root), Path(directory)
    lock = json.loads((root / "deploy/aws/platform/pdf-runtime.lock.json").read_text())
    require(lock["platform"] == "linux/amd64", "PDF runtime platform mismatch")
    requirements = root / "backend/internal/vibe/inputs/requirements.txt"
    require(hashlib.sha256(requirements.read_bytes()).hexdigest() == lock["requirements_sha256"], "PDF requirements differ from pinned runtime inputs")
    normalized = lambda name: re.sub(r"[-_.]+", "-", name.lower())
    expected = {normalized(name): version for name, version in (line.split("==") for line in requirements.read_text().splitlines() if line and not line.startswith("#"))}
    pinned = {normalized(entry["name"]): entry["version"] for entry in lock["wheels"].values()}
    # Each requirement has one provider: a pure-Python wheel or an Alpine package.
    system = {normalized(name): package for name, package in lock["system_python"].items()}
    apks = {entry["name"]: entry["version"] for entry in lock["apks"].values()}
    require(
        len(pinned) == len(lock["wheels"])
        and not set(pinned) & set(system)
        and set(pinned) | set(system) == set(expected)
        and all(pinned[name] == expected[name] for name in pinned),
        "PDF wheel inventory differs from the requirements contract",
    )
    require(
        all(re.fullmatch(re.escape(expected[name]) + r"-r[0-9]+", apks.get(package, "")) for name, package in system.items()),
        "PDF system Python packages differ from the requirements contract",
    )
    context = directory / "pdf-runtime-context"
    context.mkdir(mode=0o700)
    for group in ("apks", "wheels"):
        (context / group).mkdir(mode=0o700)
        for filename, entry in lock[group].items():
            require(Path(filename).name == filename, "Invalid PDF package filename")
            fetch(entry, context / group / filename)
            if group == "wheels":
                require_pure_wheel(context / group / filename)
    (context / "requirements.txt").write_text("".join(
        entry["name"] + "==" + entry["version"] + " --hash=sha256:" + entry["sha256"] + "\n"
        for entry in lock["wheels"].values()
    ))
    normalize_context(context)
    run([
        "docker", "build", "--platform", "linux/amd64", "--provenance=false",
        "-f", str(root / "deploy/aws/platform/Dockerfile.worker-runtime"),
        "--build-arg", "RUNTIME_IMAGE=" + local_base(run, runtime_image),
        "--label", LABEL + "=" + recipe_hash(root),
        "-t", "agentclash-pdf-runtime:verified-inputs", str(context),
    ], timeout=2400)
    detail = inspect(run, "agentclash-pdf-runtime:verified-inputs", recipe_hash(root))
    record = directory / "pdf-runtime-inputs.json"
    record.write_bytes(canonical({"inputs": lock, "image_id": detail["Id"]}))
    return detail["Id"], record


def build(root, directory, run, gate):
    """Only scanned patched bases are returned to application builds.

    gate(name, input_ref, output_id) must retain original findings and verify
    their remediation, as well as enforce the strict output-image gate.
    """
    root, directory = Path(root), Path(directory)
    recipe = root / "deploy/aws/platform"
    lock = json.loads((recipe / "inputs.lock.json").read_text())
    public = json.loads((root / "deploy/aws/images.lock.json").read_text())["images"]
    require(set(public) == set(PLATFORM), "Incomplete platform input inventory")
    require(
        all(public[name]["usage"] == "remediation-source-only" for name in DERIVED)
        and all(public[name]["usage"] == "immutable-runtime" for name in UPSTREAM),
        "Platform source/runtime classification mismatch",
    )
    build_hash = recipe_hash(root)
    reuse = platform_cache(build_hash)
    output, identity = {}, {}
    cache = directory / "platform-inputs"
    cache.mkdir(mode=0o700)
    for name, entry in lock["packages"].items():
        print("Resolving pinned public package " + name, flush=True)
        path = cache / name.replace("/", "-")
        fetch(entry, path)
    gosu = cache / "gosu.tar.gz"
    print("Resolving pinned gosu source", flush=True)
    fetch(lock["gosu"], gosu)

    def docker_build(context, filename, name, arguments, target=None):
        tag = "agentclash-platform-build:" + name
        cached = reuse / (name + ".image.tar") if reuse else None
        if cached and cached.is_file():
            print("Using the cached platform build " + name, flush=True)
            run(["docker", "load", "--input", str(cached)], timeout=600)
            return inspect(run, tag, build_hash)
        normalize_context(context)
        archive = directory / (name + ".image.tar")
        command = [
            "docker",
            "build",
            "--platform",
            "linux/amd64",
            "--output",
            "type=docker,rewrite-timestamp=true,dest=" + str(archive),
            "--provenance=false",
            "--build-arg",
            "SOURCE_DATE_EPOCH=" + str(lock["source_date_epoch"]),
            "--label",
            LABEL + "=" + build_hash,
            "-f",
            str(recipe / filename),
            "-t",
            tag,
        ]
        if target is not None:
            command += ["--target", target]
        for key, value in arguments.items():
            if key in ("BUILDER", "UPSTREAM") and value.startswith("sha256:"):
                value = local_base(run, value)
            command += ["--build-arg", key + "=" + value]
        run(command + [str(context)], timeout=2400)
        run(["docker", "load", "--input", str(archive)], timeout=600)
        if cached:
            shutil.move(archive, cached)
        else:
            archive.unlink()
        return inspect(run, tag, build_hash)

    busybox = ("busybox", "busybox-binsh", "ssl_client")
    packages = {
        "alpine": (
            "v3.24",
            (
                "libcrypto3",
                "libssl3",
                "ca-certificates-bundle",
                "ca-certificates",
                "tzdata",
                "zlib",
                "musl",
                "musl-utils",
            ),
        ),
        "go": ("v3.24", ("libcrypto3", "libssl3", "zlib")),
        "bun": (
            "v3.22",
            ("libcrypto3", "libssl3", "zlib", "musl", "musl-utils"),
        ),
        "caddy": (
            "v3.23",
            (
                "libcrypto3",
                "libssl3",
                "curl",
                "libcurl",
                "c-ares",
                "brotli-libs",
                "zlib",
                "musl",
                "musl-utils",
            ),
        ),
        "valkey": ("v3.24", ("libcrypto3", "libssl3", "openssl")),
        "postgres": (
            "v3.24",
            (
                "libcrypto3",
                "libssl3",
                "krb5-libs",
                "libxml2",
                "libxslt",
                "libuuid",
                "brotli-libs",
                "libcurl",
                "zlib",
                "musl",
                "musl-utils",
            ),
        ),
    }
    for name in packages:
        context = directory / ("platform-context-" + name)
        (context / "packages").mkdir(mode=0o700, parents=True)
        branch, names = packages[name]
        for package in (*busybox, *names):
            entry = lock["packages"][branch + "/" + package]
            destination = (
                context / "packages" / (package + "-" + entry["version"] + ".apk")
            )
            shutil.copyfile(cache / (branch + "-" + package), destination)
            os.utime(destination, (0, 0))
        with timed("platform " + name + " packages build"):
            detail = docker_build(
                context,
                "Dockerfile.packages",
                name + "-packages",
                {"UPSTREAM": public[name]["image"]},
            )
        if name in ("caddy", "postgres"):
            if name == "caddy":
                (context / "source").mkdir(mode=0o700)
                for filename in (
                    "main.go",
                    "go.mod",
                    "go.sum",
                    "apply-jose-patch.sh",
                    "JOSE-MIGRATION.md",
                    "jose_migration_test.go",
                ):
                    shutil.copyfile(
                        recipe / "caddy" / filename, context / "source" / filename
                    )
            else:
                (context / "source").mkdir(mode=0o700)
                with tarfile.open(gosu) as archive:
                    members = archive.getmembers()
                    require(
                        all(
                            not m.name.startswith("/")
                            and ".." not in m.name.split("/")
                            and Path(m.name).parts[0]
                            == "gosu-" + lock["gosu"]["version"]
                            for m in members
                        ),
                        "Unsafe upstream source archive",
                    )
                    seen = set()
                    for member in members:
                        # gosu is a single-package module; preserve its source and notices.
                        # Other entries (including upstream's .dockerignore symlink)
                        # are never extracted or traversed.
                        parts = Path(member.name).parts
                        if len(parts) == 2 and (
                            parts[1].endswith(".go")
                            or parts[1] in ("go.mod", "go.sum", "LICENSE", "NOTICE")
                        ):
                            require(
                                member.isfile() and parts[1] not in seen,
                                "Invalid or duplicate source member",
                            )
                            seen.add(parts[1])
                            (context / "source" / parts[1]).write_bytes(
                                archive.extractfile(member).read()
                            )
            shutil.copyfile(recipe / "licenses.sh", context / "licenses.sh")
            for path in context.rglob("*"):
                if path.is_file():
                    os.utime(path, (0, 0))
            binary = "caddy" if name == "caddy" else "gosu"
            with timed("platform " + name + " binary build"):
                detail = docker_build(
                    context,
                    "Dockerfile.caddy" if name == "caddy" else "Dockerfile.binary",
                    name,
                    {
                        "BUILDER": output["go"],
                        "UPSTREAM": detail["Id"],
                        "BINARY": binary,
                        "BINARY_PATH": "/usr/bin/caddy"
                        if name == "caddy"
                        else "/usr/local/bin/gosu",
                    },
                )
        with timed("platform " + name + " scan"):
            gate(name, public[name]["image"], detail["Id"])
        output[name], identity[name] = detail["Id"], detail
    # Rebuild the exact Temporal release binaries, retaining the upstream image's
    # runtime identity, configuration and schema files. Go module checksums pin
    # original source versions; only the locked security dependencies change.
    context = directory / "platform-context-temporal"
    (context / "packages").mkdir(mode=0o700, parents=True)
    for package in (*busybox, "libcrypto3", "libssl3", "zlib", "musl", "musl-utils"):
        entry = lock["packages"]["v3.24/" + package]
        destination = context / "packages" / (package + "-" + entry["version"] + ".apk")
        shutil.copyfile(cache / ("v3.24-" + package), destination)
        os.utime(destination, (0, 0))
    for component, source in (
        ("server", recipe / "temporal"),
        ("cli", recipe / "temporal/cli"),
    ):
        (context / component).mkdir(mode=0o700, parents=True)
        for filename in ("go.mod", "go.sum"):
            shutil.copyfile(source / filename, context / component / filename)
    shutil.copyfile(recipe / "licenses.sh", context / "licenses.sh")
    for name, target in (("temporal", "server"), ("temporal-admin", "admin")):
        with timed("platform " + name + " build"):
            detail = docker_build(
                context,
                "Dockerfile.temporal",
                name,
                {"BUILDER": output["go"], "UPSTREAM": public[name]["image"]},
                target=target,
            )
        with timed("platform " + name + " scan"):
            gate(name, public[name]["image"], detail["Id"])
        output[name], identity[name] = detail["Id"], detail
    for name in UPSTREAM:
        # These unchanged, immutable upstream runtimes already satisfy the same gate.
        output[name] = public[name]["image"]
        with timed("platform " + name + " scan"):
            gate(name, output[name], output[name])
    (directory / "platform-identities.json").write_bytes(canonical(identity))
    (directory / "platform-inputs.json").write_bytes(
        canonical(
            {
                "recipe_sha256": build_hash,
                "inputs": lock,
                "upstream_images": public,
                "outputs": output,
            }
        )
    )
    return output, build_hash


def selection(path):
    """Private local rehearsal inventory: exact IDs, never mutable Docker tags."""
    value = json.loads(Path(path).read_text())
    require(
        set(value["platform_images"]) == set(PLATFORM), "Incomplete rehearsal images"
    )
    images = {**value["platform_images"], **value["images"]}
    require(
        set(value["images"]) == {"api", "worker", "terminal", "app-schema"},
        "Incomplete application rehearsal images",
    )
    for ref in images.values():
        require(
            re.fullmatch(r"(?:[a-z0-9./_-]+@)?sha256:[a-f0-9]{64}", ref),
            "Rehearsals require exact image identities",
        )
    return images


def build_compose(root, directory, run, builder):
    """Export the same Compose release with locked security fixes and notices."""
    root, directory = Path(root), Path(directory)
    recipe = root / "deploy/aws/platform"
    output = directory / "compose-build"
    reuse = platform_cache(recipe_hash(root))
    cached = reuse / "compose-build" if reuse else None
    if cached and (cached / "docker-compose").is_file():
        print("Using the cached platform build compose", flush=True)
        shutil.copytree(cached, output)
        return output / "docker-compose", output / "notices"
    context = directory / "compose-build-context"
    (context / "source").mkdir(mode=0o700, parents=True)
    for name in ("go.mod", "go.sum"):
        shutil.copyfile(recipe / "compose" / name, context / "source" / name)
    shutil.copyfile(recipe / "licenses.sh", context / "licenses.sh")
    normalize_context(context)
    # Docker's local context cache can reuse stale same-size files when every
    # input has the same normalized mtime. Keep timestamps deterministic while
    # making changed module pins visible to the context transfer.
    for name in ("go.mod", "go.sum"):
        path = context / "source" / name
        stamp = 1 + int(hashlib.sha256(path.read_bytes()).hexdigest()[:7], 16)
        os.utime(path, (stamp, stamp))
    run(
        [
            "docker",
            "build",
            "--platform",
            "linux/amd64",
            "--provenance=false",
            "--target",
            "export",
            "--build-arg",
            "BUILDER=" + local_base(run, builder),
            "--output",
            "type=local,dest=" + str(output),
            "-f",
            str(recipe / "Dockerfile.compose"),
            str(context),
        ],
        timeout=2400,
    )
    if cached:
        shutil.copytree(output, cached)
    return output / "docker-compose", output / "notices"
