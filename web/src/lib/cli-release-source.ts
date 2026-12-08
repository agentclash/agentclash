import { readFileSync } from "node:fs";
import path from "node:path";
import { parseLatestCliRelease, type CliRelease } from "@/lib/cli-release";

// The latest CLI release is read from cli/CHANGELOG.md, which Release Please
// rewrites in every release PR. Deriving it at render time keeps the
// homepage, /md and /llms.txt in step with the real release without a second
// copy of the version to forget. next.config.ts traces the file into the
// server bundle.

export const CLI_CHANGELOG_PATH = path.join(process.cwd(), "..", "cli", "CHANGELOG.md");

export function readLatestCliRelease(file: string): CliRelease | null {
  try {
    return parseLatestCliRelease(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Returns a memoized reader for one changelog file. A missing or unparsable
 * file is logged once and yields null, so pages omit the release line rather
 * than show a stale one.
 */
export function cliReleaseLoader(file: string): () => CliRelease | null {
  let cached: { value: CliRelease | null } | undefined;
  return () => {
    if (cached) return cached.value;
    const value = readLatestCliRelease(file);
    if (value === null) {
      console.error(
        JSON.stringify({ level: "error", event: "cli_release_unavailable", path: file }),
      );
    }
    cached = { value };
    return value;
  };
}

/** Latest CLI release from the repository changelog, or null if unreadable. */
export const getLatestCliRelease = cliReleaseLoader(CLI_CHANGELOG_PATH);
