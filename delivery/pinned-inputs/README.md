# Retained public build inputs

These unmodified upstream packages let the build use the same bytes after a mirror removes them. The downloader checks the locked SHA256 before use. The locks in `deploy/aws/platform/inputs.lock.json` and `deploy/aws/platform/pdf-runtime.lock.json` record the source URLs and versions. Each archive includes its package metadata and license declarations.

When a lock changes, remove the retained file and its list entry if neither lock uses its SHA256. The retained input test checks that each file matches its SHA256, a lock entry, and this list.

- v3.23/c-ares 1.34.9-r0 (`90a5da68630b32cddbd5e5fd68f0f244f065f812f97fded3252800dbe6c6c85c`); license = MIT.

## Notices and corresponding source

These are unmodified upstream packages; they are not governed by AgentClash's license. The original package metadata and signatures remain inside the archives. Upstream notices are retained in `notices/`; the source links below document the previously retained packages.

- c-ares: [source and notices](https://github.com/c-ares/c-ares/tree/v1.34.9), [Alpine build source](https://github.com/alpinelinux/aports/tree/5d4c6f7c12416f51673a8364ae60a3046345f11f/main/c-ares).
- CA certificates and bundle: [corresponding source](https://gitlab.alpinelinux.org/alpine/ca-certificates/-/archive/20260909/ca-certificates-20260909.tar.bz2), [Alpine build source](https://github.com/alpinelinux/aports/tree/eb7078df3a16d666e8f7723f94bb92e00d4b9236/main/ca-certificates). Mozilla certificate source is governed by the [Mozilla Public License 2.0](https://www.mozilla.org/en-US/MPL/2.0/); package utilities retain their upstream notices.
- tzdata: [corresponding public-domain source](https://data.iana.org/time-zones/releases/tzdata2026d.tar.gz), [Alpine build source](https://github.com/alpinelinux/aports/tree/a19caf9fe771707618d4d9e4fa2dd9db8155b461/main/tzdata).
