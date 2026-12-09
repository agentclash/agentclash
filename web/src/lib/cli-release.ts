// Pure helpers for the latest CLI release. The server-side reader lives in
// cli-release-source.ts so client components can import these without
// pulling node:fs into the browser bundle.

export interface CliRelease {
  version: string;
  date: string;
}

export const CLI_CHANGELOG_URL =
  "https://github.com/agentclash/agentclash/blob/main/cli/CHANGELOG.md";
export const CLI_RELEASES_URL = "https://github.com/agentclash/agentclash/releases";

// Release Please heading: "## [3.0.0](https://.../compare/v2.13.1...v3.0.0) (2026-11-24)".
// The first release has no compare link: "## 0.1.0 (2026-04-01)".
const RELEASE_HEADING =
  /^## (?:\[(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]\([^)\s]+\)|(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)) \((\d{4})-(\d{2})-(\d{2})\)\s*$/;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function isCalendarDate(year: number, month: number, day: number): boolean {
  // An out-of-range month has no entry, so its limit is 0 and every day fails.
  const limit = month === 2 && isLeapYear(year) ? 29 : (DAYS_IN_MONTH[month - 1] ?? 0);
  return day >= 1 && day <= limit;
}

/**
 * Returns the newest release in a Release Please changelog. Only the first
 * level-2 heading is considered: if it is not a well-formed release heading
 * the result is null, so a format change hides the line instead of showing
 * an older release as the latest.
 */
export function parseLatestCliRelease(markdown: string): CliRelease | null {
  // A Markdown h2 is "##" followed by a space, a tab or the end of the line.
  const heading = markdown.split(/\r?\n/).find((line) => /^##(?:[ \t]|$)/.test(line)) ?? "";
  const match = RELEASE_HEADING.exec(heading);
  if (!match) return null;
  const [, linkedVersion, bareVersion, year, month, day] = match;
  if (!isCalendarDate(Number(year), Number(month), Number(day))) return null;
  return {
    version: linkedVersion ?? bareVersion,
    date: `${year}-${month}-${day}`,
  };
}

export function cliReleaseTagUrl(release: CliRelease): string {
  return `${CLI_RELEASES_URL}/tag/v${release.version}`;
}

export function cliReleaseSentence(release: CliRelease): string {
  return `Latest CLI release: v${release.version}, dated ${release.date} in the CLI changelog.`;
}

export function renderCliReleaseMarkdown(release: CliRelease | null): string[] {
  if (!release) return [];
  return [
    `${cliReleaseSentence(release)} Install it with \`npm i -g agentclash\`.`,
    "",
    `- [Release v${release.version}](${cliReleaseTagUrl(release)})`,
    `- [CLI changelog](${CLI_CHANGELOG_URL})`,
    `- [All releases](${CLI_RELEASES_URL})`,
  ];
}
