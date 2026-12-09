import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CliReleaseNote } from "@/components/marketing/cli-release-note";
import {
  CLI_CHANGELOG_URL,
  CLI_RELEASES_URL,
  cliReleaseSentence,
  cliReleaseTagUrl,
  parseLatestCliRelease,
  renderCliReleaseMarkdown,
} from "@/lib/cli-release";
import {
  CLI_CHANGELOG_PATH,
  cliReleaseLoader,
  getLatestCliRelease,
  readLatestCliRelease,
} from "@/lib/cli-release-source";
import { buildPublicLlmsFull, buildPublicLlmsIndex, resolvePublicContent } from "@/lib/public-content";

const REPO_ROOT = path.join(process.cwd(), "..");
const DAY_MS = 24 * 60 * 60 * 1000;

function releaseDatesWithinOneDay(a: string, b: string): boolean {
  const gap = Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`);
  return Number.isFinite(gap) && Math.abs(gap) <= DAY_MS;
}

describe("parseLatestCliRelease", () => {
  it("reads a Release Please heading with a compare link", () => {
    expect(
      parseLatestCliRelease(
        "# Changelog\n\n## [3.0.0](https://github.com/agentclash/agentclash/compare/v2.13.1...v3.0.0) (2026-11-24)\n\n### Bug Fixes\n\n## [2.13.1](https://x) (2026-11-20)\n",
      ),
    ).toEqual({ version: "3.0.0", date: "2026-11-24" });
  });

  it("reads the bare heading of a first release and CRLF line endings", () => {
    expect(parseLatestCliRelease("# Changelog\r\n\r\n## 0.1.0 (2026-04-01)\r\n")).toEqual({
      version: "0.1.0",
      date: "2026-04-01",
    });
  });

  it("keeps prerelease suffixes", () => {
    expect(parseLatestCliRelease("## [1.0.0-rc.1](https://x) (2026-01-02)")).toEqual({
      version: "1.0.0-rc.1",
      date: "2026-01-02",
    });
  });

  it("returns null when the first h2 is not a release, instead of falling back to an older one", () => {
    expect(
      parseLatestCliRelease("## Unreleased\n\n## [2.0.0](https://x) (2026-01-01)\n"),
    ).toBeNull();
  });

  it.each([
    ["a tab", "##\tUnreleased\n## [2.0.0](https://x) (2026-01-01)\n"],
    ["nothing", "##\n## [2.0.0](https://x) (2026-01-01)\n"],
  ])("treats ## followed by %s as the first h2", (_name, input) => {
    expect(parseLatestCliRelease(input)).toBeNull();
  });

  it("ignores h3 headings that look like releases", () => {
    expect(
      parseLatestCliRelease("### [9.9.9](https://x) (2026-01-01)\n## [2.0.0](https://x) (2026-01-01)\n"),
    ).toEqual({ version: "2.0.0", date: "2026-01-01" });
  });

  it.each([
    ["no headings", "# Changelog\n"],
    ["empty", ""],
    ["impossible date", "## [2.0.0](https://x) (2026-02-30)"],
    ["Feb 29 outside a leap year", "## [2.0.0](https://x) (2026-02-29)"],
    ["Feb 29 in a century non-leap year", "## [2.0.0](https://x) (2100-02-29)"],
    ["31st of a 30-day month", "## [2.0.0](https://x) (2026-04-31)"],
    ["day 32", "## [2.0.0](https://x) (2026-01-32)"],
    ["month 00", "## [2.0.0](https://x) (2026-00-10)"],
    ["month 13", "## [2.0.0](https://x) (2026-13-01)"],
    ["day 00", "## [2.0.0](https://x) (2026-01-00)"],
    ["missing date", "## [2.0.0](https://x)"],
    ["trailing text", "## [2.0.0](https://x) (2026-01-01) extra"],
    ["leading text", "x ## [2.0.0](https://x) (2026-01-01)"],
    ["two-part version", "## [2.0](https://x) (2026-01-01)"],
    ["link with spaces", "## [2.0.0](https://x y) (2026-01-01)"],
    ["no space before date", "## [2.0.0](https://x)(2026-01-01)"],
    ["short year", "## 2.0.0 (226-01-01)"],
    ["unbracketed version with link", "## 2.0.0(https://x) (2026-01-01)"],
  ])("returns null for %s", (_name, input) => {
    expect(parseLatestCliRelease(input)).toBeNull();
  });

  it.each([
    ["2028-02-29"],
    ["2000-02-29"],
    ["2026-02-28"],
    ["2026-12-31"],
    ["2026-01-31"],
    ["2028-01-31"],
    ["2028-12-31"],
    ["2026-04-30"],
    ["2026-01-01"],
  ])("accepts the valid date %s", (date) => {
    expect(parseLatestCliRelease(`## [2.0.0](https://x) (${date})`)).toEqual({ version: "2.0.0", date });
  });

  it("accepts leap days and trailing whitespace", () => {
    expect(parseLatestCliRelease("## [2.0.0](https://x) (2028-02-29)  ")).toEqual({
      version: "2.0.0",
      date: "2028-02-29",
    });
  });

  it("round-trips any generated release heading", () => {
    const semver = fc
      .tuple(fc.nat(999), fc.nat(999), fc.nat(999), fc.option(fc.stringMatching(/^[0-9A-Za-z][0-9A-Za-z.-]{0,8}$/), { nil: undefined }))
      .map(([a, b, c, pre]) => `${a}.${b}.${c}${pre ? `-${pre}` : ""}`);
    const day = fc
      .date({ min: new Date("2000-01-01T00:00:00Z"), max: new Date("2099-12-31T00:00:00Z"), noInvalidDate: true })
      .map((d) => d.toISOString().slice(0, 10));
    fc.assert(
      fc.property(semver, day, fc.boolean(), fc.string({ maxLength: 40 }), (version, date, linked, preamble) => {
        const safePreamble = preamble.replace(/(^|\n)#/g, "$1x");
        const heading = linked
          ? `## [${version}](https://github.com/agentclash/agentclash/compare/v0.0.0...v${version}) (${date})`
          : `## ${version} (${date})`;
        expect(parseLatestCliRelease(`${safePreamble}\n${heading}\n\n## [0.0.1](https://x) (2000-01-01)\n`)).toEqual({
          version,
          date,
        });
      }),
    );
  });

  it("only ever returns values that appear in the input", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (input) => {
        const release = parseLatestCliRelease(`## ${input}`);
        if (release) {
          expect(input).toContain(release.version);
          expect(input).toContain(`(${release.date})`);
        }
      }),
    );
  });
});

describe("release formatting", () => {
  const release = { version: "3.0.0", date: "2026-11-24" };

  it("links to the CLI changelog and releases on GitHub", () => {
    expect(CLI_CHANGELOG_URL).toBe("https://github.com/agentclash/agentclash/blob/main/cli/CHANGELOG.md");
    expect(CLI_RELEASES_URL).toBe("https://github.com/agentclash/agentclash/releases");
  });

  it("builds the tag URL and sentence", () => {
    expect(cliReleaseTagUrl(release)).toBe(
      "https://github.com/agentclash/agentclash/releases/tag/v3.0.0",
    );
    expect(cliReleaseSentence(release)).toBe("Latest CLI release: v3.0.0, dated 2026-11-24 in the CLI changelog.");
  });

  it("renders Markdown with release, changelog and releases links", () => {
    expect(renderCliReleaseMarkdown(release)).toEqual([
      "Latest CLI release: v3.0.0, dated 2026-11-24 in the CLI changelog. Install it with `npm i -g agentclash`.",
      "",
      "- [Release v3.0.0](https://github.com/agentclash/agentclash/releases/tag/v3.0.0)",
      `- [CLI changelog](${CLI_CHANGELOG_URL})`,
      `- [All releases](${CLI_RELEASES_URL})`,
    ]);
    expect(renderCliReleaseMarkdown(null)).toEqual([]);
  });

  it("renders the homepage note with a machine-readable date", () => {
    const html = renderToStaticMarkup(<CliReleaseNote release={release} />);
    expect(html).toContain('href="https://github.com/agentclash/agentclash/releases/tag/v3.0.0"');
    expect(html).toContain(">v3.0.0</a>");
    expect(html).toContain('<time dateTime="2026-11-24" class="whitespace-nowrap">2026-11-24</time>');
    expect(html).toContain(`href="${CLI_CHANGELOG_URL}"`);
    expect(html).toContain("Latest CLI release: <a");
    expect(html).toContain("</a>, dated <time");
  });
});

describe("repository release data", () => {
  const manifest = JSON.parse(
    readFileSync(path.join(REPO_ROOT, ".github", ".release-please-manifest.json"), "utf8"),
  ) as { cli: string };

  it("reads cli/CHANGELOG.md from the repository root", () => {
    expect(CLI_CHANGELOG_PATH).toBe(path.join(REPO_ROOT, "cli", "CHANGELOG.md"));
  });

  it("agrees with the Release Please manifest", () => {
    const release = getLatestCliRelease();
    expect(release).not.toBeNull();
    expect(release?.version).toBe(manifest.cli);
    expect(getLatestCliRelease()).toBe(release);
  });

  it("matches the README release line", () => {
    const readme = readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
    const release = getLatestCliRelease();
    expect(release).not.toBeNull();
    const line = readme.split("\n").find((l) => l.includes("x-release-please-version-date"));
    expect(line).toContain(`v${release?.version}`);
    // Same tolerance as sameRelease in cli/release_status_test.go: Release
    // Please dates the changelog and the README from two clock reads, so a
    // run across midnight can leave them one day apart.
    const readmeDate = line?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    expect(readmeDate).toBeDefined();
    expect(releaseDatesWithinOneDay(readmeDate!, release!.date)).toBe(true);
  });

  it("allows a one-day gap between the README and changelog dates, and no more", () => {
    expect(releaseDatesWithinOneDay("2026-11-24", "2026-11-24")).toBe(true);
    expect(releaseDatesWithinOneDay("2026-11-25", "2026-11-24")).toBe(true);
    expect(releaseDatesWithinOneDay("2026-11-23", "2026-11-24")).toBe(true);
    expect(releaseDatesWithinOneDay("2026-12-01", "2026-11-30")).toBe(true);
    expect(releaseDatesWithinOneDay("2026-11-26", "2026-11-24")).toBe(false);
    expect(releaseDatesWithinOneDay("2026-11-22", "2026-11-24")).toBe(false);
    expect(releaseDatesWithinOneDay("not-a-date", "2026-11-24")).toBe(false);
  });

  it("returns null for a missing file", () => {
    expect(readLatestCliRelease(path.join(REPO_ROOT, "does-not-exist.md"))).toBeNull();
  });

  it("retries after a failed read and caches the first successful parse", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cli-release-"));
    const file = path.join(dir, "CHANGELOG.md");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const load = cliReleaseLoader(file);
      expect(load()).toBeNull();
      writeFileSync(file, "## [4.0.0](https://x) (2027-01-02)\n");
      expect(load()).toEqual({ version: "4.0.0", date: "2027-01-02" });
      writeFileSync(file, "## [5.0.0](https://x) (2027-02-03)\n");
      expect(load()).toEqual({ version: "4.0.0", date: "2027-01-02" });
      expect(error).toHaveBeenCalledTimes(1);
    } finally {
      error.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("logs a missing changelog only once", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const missing = path.join(REPO_ROOT, "does-not-exist.md");
      const load = cliReleaseLoader(missing);
      expect(load()).toBeNull();
      expect(load()).toBeNull();
      expect(error).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(error.mock.calls[0][0]))).toEqual({
        level: "error",
        event: "cli_release_unavailable",
        path: missing,
      });
    } finally {
      error.mockRestore();
    }
  });

  it("does not log when the changelog parses", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(cliReleaseLoader(CLI_CHANGELOG_PATH)()).toEqual(getLatestCliRelease());
      expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  it("puts the release in llms.txt, llms-full.txt and the homepage Markdown", () => {
    const release = getLatestCliRelease();
    const sentence = `Latest CLI release: v${release?.version}, dated ${release?.date} in the CLI changelog.`;
    const llms = buildPublicLlmsIndex("https://www.agentclash.dev");
    expect(llms).toContain(`${sentence} Release notes: ${CLI_CHANGELOG_URL}\n\nUse the exact Markdown URLs`);
    expect(llms.indexOf(sentence)).toBeLessThan(llms.indexOf("## Core entrypoints"));
    const home = resolvePublicContent("/")?.renderMarkdown("https://www.agentclash.dev") ?? "";
    expect(home).toContain(`## Latest CLI release\n\n${sentence}`);
    expect(home).toContain(sentence);
    expect(home.trimEnd().endsWith(`- [All releases](${CLI_RELEASES_URL})`)).toBe(true);
    // llms-full renders every doc and blog post, which is slow on a busy runner.
    expect(buildPublicLlmsFull("https://www.agentclash.dev")).toContain(sentence);
  }, 30_000);
});
