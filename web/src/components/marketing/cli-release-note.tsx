import {
  CLI_CHANGELOG_URL,
  cliReleaseTagUrl,
  type CliRelease,
} from "@/lib/cli-release";

export function CliReleaseNote({ release }: { release: CliRelease }) {
  return (
    <p
      data-testid="cli-release-note"
      className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 break-words text-xs font-[family-name:var(--font-mono)] text-white/45"
    >
      <span>
        {"Latest CLI release: "}
        <a
          href={cliReleaseTagUrl(release)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white/70 underline underline-offset-4 hover:text-white"
        >
          {`v${release.version}`}
        </a>
        {", dated "}
        <time dateTime={release.date} className="whitespace-nowrap">
          {release.date}
        </time>
      </span>
      <a
        href={CLI_CHANGELOG_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-white/55 underline underline-offset-4 hover:text-white"
      >
        Changelog
      </a>
    </p>
  );
}
