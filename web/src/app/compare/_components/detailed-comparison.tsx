import Link from "next/link";
import type { ReactNode } from "react";
import {
  AGENTCLASH_CRITERIA,
  comparisonRows,
  lastCheckedLabel,
  type DetailedComparison,
  type SourceLink,
  type SourcedPoint,
} from "@/lib/comparison-details";

// Renders `code` spans written with backticks in the comparison copy.
export function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
          <code
            key={index}
            className="break-words rounded bg-white/[0.06] px-1 py-0.5 font-[family-name:var(--font-mono)] text-[0.85em] text-white/80"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}

function SourceAnchor({ source }: { source: SourceLink }) {
  const className =
    "underline decoration-white/20 underline-offset-2 transition-colors hover:text-white/80 hover:decoration-white/50";
  if (source.href.startsWith("/")) {
    return (
      <Link href={source.href} className={className}>
        {source.label}
      </Link>
    );
  }
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {source.label}
    </a>
  );
}

export function Sources({ sources }: { sources: SourceLink[] }) {
  if (sources.length === 0) return null;
  return (
    <span className="mt-2 block text-2xs leading-5 text-white/40">
      Source{sources.length > 1 ? "s" : ""}:{" "}
      {sources.map((source, index) => (
        <span key={source.href}>
          {index > 0 ? ", " : null}
          <SourceAnchor source={source} />
        </span>
      ))}
    </span>
  );
}

function PointList({ points }: { points: SourcedPoint[] }) {
  return (
    <ul className="mt-5 space-y-5">
      {points.map((point) => (
        <li key={point.text} className="text-sm leading-7 text-white/70">
          <InlineText text={point.text} />
          <Sources sources={point.sources} />
        </li>
      ))}
    </ul>
  );
}

function Section({
  children,
  bordered = false,
}: {
  children: ReactNode;
  bordered?: boolean;
}) {
  return (
    <section
      className={`px-6 py-16 sm:px-12 ${bordered ? "border-y border-white/[0.06]" : ""}`}
    >
      <div className="mx-auto max-w-[1080px]">{children}</div>
    </section>
  );
}

export function DetailedComparisonSections({
  comparison,
}: {
  comparison: DetailedComparison;
}) {
  const { name } = comparison;
  return (
    <>
      {comparison.intro && (
        <Section bordered>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">The short answer</h2>
          <p className="mt-5 max-w-[76ch] text-sm leading-7 text-white/70">{comparison.intro.answer}</p>
        </Section>
      )}
      <Section bordered>
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          What each tool is for
        </h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-md border border-white/[0.08] bg-white/[0.03] p-6">
            <h3 className="text-lg font-semibold tracking-tight text-white">
              {name}
            </h3>
            <p className="mt-4 text-sm leading-7 text-white/65">
              <InlineText text={comparison.summary.competitor.text} />
            </p>
            <Sources sources={comparison.summary.competitor.sources} />
          </div>
          <div className="rounded-md border border-white/[0.08] bg-white/[0.03] p-6">
            <h3 className="text-lg font-semibold tracking-tight text-white">
              AgentClash
            </h3>
            <p className="mt-4 text-sm leading-7 text-white/65">
              <InlineText text={comparison.summary.agentclash.text} />
            </p>
            <Sources sources={comparison.summary.agentclash.sources} />
          </div>
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Where {name} is better
            </h2>
            <PointList points={comparison.competitorBetter} />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Where AgentClash is better
            </h2>
            <PointList points={comparison.agentclashBetter} />
          </div>
        </div>
      </Section>

      <Section bordered>
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          AgentClash vs {name}: criteria
        </h2>
        <p className="mt-3 max-w-[70ch] text-sm leading-7 text-white/55">
          Each {name} cell links the public page it comes from. {lastCheckedLabel(comparison.lastChecked)}.
        </p>
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.14]">
                <th
                  scope="col"
                  className="w-[18%] py-4 pr-4 text-2xs font-medium uppercase tracking-[0.16em] text-white/40"
                >
                  Criterion
                </th>
                <th
                  scope="col"
                  className="w-[41%] px-3 py-4 text-sm font-semibold text-white"
                >
                  AgentClash
                </th>
                <th
                  scope="col"
                  className="w-[41%] px-3 py-4 text-sm font-semibold text-white"
                >
                  {name}
                </th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows(comparison).map((row) => (
                <tr
                  key={row.label}
                  className="border-b border-white/[0.06] align-top"
                >
                  <th
                    scope="row"
                    className="py-5 pr-4 text-sm font-normal text-white/85"
                  >
                    {row.label}
                  </th>
                  <td className="px-3 py-5 text-sm leading-6 text-white/70">
                    <InlineText text={row.agentclash.text} />
                    <Sources sources={row.agentclash.sources} />
                  </td>
                  <td className="px-3 py-5 text-sm leading-6 text-white/70">
                    <InlineText text={row.competitor.text} />
                    <Sources sources={row.competitor.sources} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      {comparison.intro && (
        <Section>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Pricing and licensing</h2>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm leading-6 text-white/70">
              <thead><tr><th scope="col" className="p-3">Tool</th><th scope="col" className="p-3">Plans and metering</th><th scope="col" className="p-3">License</th></tr></thead>
              <tbody>
                {[
                  { name: "AgentClash", price: AGENTCLASH_CRITERIA.price, license: AGENTCLASH_CRITERIA.license },
                  { name, price: comparison.criteria.price, license: comparison.criteria.license },
                ].map((row) => (
                  <tr key={row.name} className="border-t border-white/[0.1] align-top">
                    <th scope="row" className="p-3 text-white">{row.name}</th>
                    <td className="p-3"><InlineText text={row.price.text} /><Sources sources={row.price.sources} /></td>
                    <td className="p-3"><InlineText text={row.license.text} /><Sources sources={row.license.sources} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {name === "Braintrust" && <p className="mt-4 text-sm leading-7 text-white/60">AgentClash meters eval runs per workspace; Braintrust meters processed data, scores and credits. Compare costs at your own volume.</p>}
          {name === "LangSmith" && <p className="mt-4 text-sm leading-7 text-white/60">AgentClash has flat plan prices and no per-seat charge. Pro is cheaper for teams with more than one Plus seat; Team is cheaper than three Plus seats. AgentClash meters eval runs per workspace, while LangSmith charges per seat and for traces beyond its allowance.</p>}
          {name === "Langfuse" && <p className="mt-4 text-sm leading-7 text-white/60">AgentClash meters eval runs per workspace; Langfuse meters units, where each trace, observation, score and facet result counts as one. Compare costs at your own volume. {lastCheckedLabel(comparison.lastChecked)}.</p>}
        </Section>
      )}
      {comparison.together && (
        <Section bordered>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Using {name} and AgentClash together
          </h2>
          <PointList points={comparison.together.points} />
          <p className="mt-6 text-sm leading-7 text-white/70">
            Related:{" "}
            {comparison.together.related.map((link, index) => (
              <span key={link.href}>
                {index > 0 ? ", " : null}
                <SourceAnchor source={link} />
              </span>
            ))}
          </p>
        </Section>
      )}
    </>
  );
}
