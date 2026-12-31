import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  JsonLd,
  SITE_URL,
  breadcrumbSchema,
  faqSchema,
  productSchema,
} from "@/components/marketing/json-ld";
import {
  COMPARISON_COLUMNS,
  COMPARISON_ROWS,
  COMPETITORS,
  MARK_LABEL,
} from "@/lib/comparison-data";
import {
  ALTERNATIVES,
  HUB_ANSWER,
  HUB_FAQ,
  HUB_ROWS,
  HUB_TABLE,
  alternativeHref,
} from "@/lib/comparison-hub";
import { markdownAlternate, ogImageUrl } from "@/lib/seo";
import { AGENT_EVALUATION_FEATURES } from "@/lib/seo-features";
import { TOOL_COMPARISON } from "@/lib/tool-comparison";
import { CompareShell } from "./_components/compare-shell";
import { InlineText } from "./_components/detailed-comparison";
import { TrackedLink } from "@/components/analytics/tracked-cta";

const PAGE_PATH = "/compare";
const PAGE_TITLE =
  "Compare AI Agent Evaluation Tools | AgentClash";
const PAGE_DESCRIPTION =
  "Compare AgentClash with Promptfoo, Braintrust, LangSmith, Maxim AI and 11 other agent evals tools. Find LangSmith and Braintrust alternatives, with sources.";
const SOCIAL_IMAGE = ogImageUrl({
  title: "AgentClash compared",
  subtitle: "Harnesses, eval frameworks, and observability platforms",
  kind: "Compare",
});

const faqItems = [
  ...HUB_FAQ,
  {
    question: "What kinds of tools does this page compare?",
    answer:
      "Three kinds. Agent harnesses and eval frameworks such as Harbor and Inspect AI run agents on tasks in sandboxes. Observability and eval platforms such as Braintrust, LangSmith, and Langfuse trace production apps and run evals and experiments. AgentClash runs several agents on the same task, each in its own sandbox, and gates CI on a comparison with a saved baseline.",
  },
  {
    question: "Where are other tools the better choice?",
    answer:
      "Harbor for public benchmarks such as Terminal-Bench and RL rollouts. Inspect AI for research evals in Python and its library of over 200 ready-made evals. Braintrust, LangSmith, and Langfuse for production tracing and online evaluation, which AgentClash does not do. Each comparison page lists these points with sources.",
  },
  {
    question: "Is AgentClash open source?",
    answer:
      "Yes. AgentClash is open source under the MIT license. You can self-host it or run against the hosted backend, and the CLI ships on npm as the agentclash package.",
  },
  {
    question: "Which AgentClash alternative should I choose?",
    answer:
      "If you mainly need production tracing, online scoring, and datasets, an observability platform fits better. If you need to run multi-turn, tool-using agents on the same task in sandboxes and fail a pull request on a regression, AgentClash is the closer fit. The tools can run side by side.",
  },
];

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_PATH, types: markdownAlternate(PAGE_PATH) },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_PATH,
    type: "website",
    locale: "en_US",
    siteName: "AgentClash",
    images: [{ url: SOCIAL_IMAGE, width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [{ url: SOCIAL_IMAGE, alt: PAGE_TITLE }],
  },
};

const itemListSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "AgentClash comparisons",
  url: `${SITE_URL}${PAGE_PATH}`,
  itemListElement: [
    ...COMPETITORS.map((competitor) => ({
      name: `AgentClash vs ${competitor.name}`,
      path: `/compare/${competitor.slug}`,
    })),
    TOOL_COMPARISON,
  ].map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    url: `${SITE_URL}${path}`,
  })),
};

export default function ComparePage() {
  return (
    <>
      <JsonLd
        id="agentclash-compare-hub-schema"
        data={[
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Compare", url: PAGE_PATH },
          ]),
          faqSchema(faqItems),
          productSchema({
            name: "AgentClash",
            description: PAGE_DESCRIPTION,
            url: PAGE_PATH,
            applicationSubCategory: "AI agent evaluation platform",
            featureList: AGENT_EVALUATION_FEATURES,
          }),
          itemListSchema,
        ]}
      />
      <CompareShell>
        <section className="px-6 py-20 sm:px-12 sm:py-28">
          <div className="mx-auto max-w-[1440px]">
            <nav className="flex items-center gap-2 text-xs text-white/35">
              <Link href="/" className="transition-colors hover:text-white/70">
                Home
              </Link>
              <span>/</span>
              <span>Compare</span>
            </nav>
            <p className="mt-10 font-[family-name:var(--font-mono)] text-2xs uppercase tracking-normal text-cyan-200/70">
              Compare
            </p>
            <h1 className="mt-5 max-w-[22ch] font-[family-name:var(--font-display)] text-4xl font-normal leading-[1.05] tracking-tight text-white sm:text-6xl">
              How AgentClash compares to other evaluation tools
            </h1>
            <p className="mt-8 max-w-[64ch] text-base leading-8 text-white/62 sm:text-lg">
              {PAGE_DESCRIPTION}
            </p>
          </div>
        </section>

        <section className="border-t border-white/[0.06] px-6 py-16 sm:px-12">
          <div className="mx-auto max-w-[1440px]">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {HUB_ANSWER.title}
            </h2>
            {HUB_ANSWER.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-4 max-w-[76ch] text-base leading-8 text-white/70">
                {paragraph}
              </p>
            ))}

            <h2 className="mt-16 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {HUB_TABLE.title}
            </h2>
            <p className="mt-3 max-w-[70ch] text-sm leading-7 text-white/55">
              {HUB_TABLE.description}
            </p>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[1080px] border-collapse text-left text-sm leading-6 text-white/70">
                <thead>
                  <tr className="border-b border-white/[0.14] text-white">
                    {HUB_TABLE.columns.map((column) => (
                      <th key={column} scope="col" className="px-3 py-4 font-semibold first:pl-0">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {HUB_ROWS.map((row) => (
                    <tr key={row.slug} className="border-b border-white/[0.06] align-top">
                      <th scope="row" className="py-4 pr-3 font-medium text-white">
                        <Link
                          href={`/compare/${row.slug}`}
                          className="underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white"
                        >
                          {row.name}
                        </Link>
                      </th>
                      {[row.category, row.license, row.selfHost, row.ciGate, row.pickIf].map(
                        (cell, index) => (
                          <td key={HUB_TABLE.columns[index + 1]} className="px-3 py-4">
                            <InlineText text={cell} />
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="px-6 pb-16 sm:px-12">
          <div className="mx-auto grid max-w-[1440px] gap-6 lg:grid-cols-2">
            {ALTERNATIVES.map((list) => (
              <div
                key={list.id}
                id={list.id}
                className="scroll-mt-8 rounded-md border border-white/[0.08] bg-white/[0.03] p-6"
              >
                <h2 className="text-2xl font-semibold tracking-tight text-white">{list.title}</h2>
                <p className="mt-4 text-sm leading-7 text-white/65">{list.intro}</p>
                <ul className="mt-5 space-y-3 text-sm leading-7 text-white/70">
                  {list.options.map((option) => (
                    <li key={option.name}>
                      <Link
                        href={alternativeHref(option.name)}
                        className="font-medium text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white"
                      >
                        {option.name}
                      </Link>{" "}
                      {option.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-white/[0.06] px-6 py-16 sm:px-12">
          <div className="mx-auto max-w-[1440px]">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Capability comparison
            </h2>
            <p className="mt-3 max-w-[70ch] text-sm leading-7 text-white/55">
              The capabilities below are the ones AgentClash is built around:
              running tool-using agents on the same task in a sandbox and
              scoring the trajectory. The other tools are built for other jobs
              as well, such as production tracing and online evaluation, which
              this table does not cover. The comparison pages list those
              strengths with sources.
            </p>
            <div className="mt-10 overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.14]">
                    <th
                      scope="col"
                      className="py-4 pr-4 text-2xs font-medium uppercase tracking-[0.16em] text-white/40"
                    >
                      Capability
                    </th>
                    {COMPARISON_COLUMNS.map((column) => (
                      <th
                        key={column.name}
                        scope="col"
                        className={`px-3 py-4 text-center align-bottom ${
                          column.highlight ? "text-white" : "text-white/55"
                        }`}
                      >
                        <span className="block text-sm font-semibold">
                          {column.name}
                        </span>
                        <span className="mt-1 block text-2xs font-[family-name:var(--font-mono)] uppercase tracking-[0.2em] text-white/35">
                          {column.tag}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr
                      key={row.label}
                      className="border-b border-white/[0.06] align-top"
                    >
                      <th scope="row" className="py-5 pr-6 font-normal">
                        <span className="block text-base text-white/85">
                          {row.label}
                        </span>
                        <span className="mt-1 block max-w-[42ch] text-xs leading-5 text-white/40">
                          {row.sub}
                        </span>
                      </th>
                      {row.cells.map((cell, index) => (
                        <td
                          key={COMPARISON_COLUMNS[index].name}
                          className={`px-3 py-5 text-center text-sm ${
                            index === 0
                              ? "font-medium text-white"
                              : "text-white/55"
                          }`}
                        >
                          {MARK_LABEL[cell]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="px-6 py-16 sm:px-12 sm:py-24">
          <div className="mx-auto max-w-[1440px]">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Compare AgentClash side by side
            </h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {COMPETITORS.map((competitor) => (
                <Link
                  key={competitor.slug}
                  href={`/compare/${competitor.slug}`}
                  className="group rounded-md border border-white/[0.08] bg-white/[0.03] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-base font-semibold text-white">
                      AgentClash vs {competitor.name}
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-white/35 transition-colors group-hover:text-white/75" />
                  </div>
                  <span className="mt-2 block text-sm leading-6 text-white/50">
                    {competitor.name} is categorized here as {competitor.tag}.
                  </span>
                </Link>
              ))}
            </div>
            <p className="mt-8 max-w-[70ch] text-sm leading-7 text-white/55">
              These pages compare AgentClash with one tool at a time. To compare
              three open-source tools with each other, read{" "}
              <Link
                href={TOOL_COMPARISON.path}
                className="text-white/80 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
              >
                {TOOL_COMPARISON.name}
              </Link>
              . For the wider field, read{" "}
              <Link
                href="/blog/top-ai-agent-evaluation-tools-2026"
                className="text-white/80 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
              >
                AI agent evaluation tools compared
              </Link>
              . If you need to read the code and run it yourself, start with{" "}
              <Link
                href="/open-source-ai-agent-evaluation"
                className="text-white/80 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
              >
                open source AI agent evaluation
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="border-t border-white/[0.06] px-6 py-16 sm:px-12 sm:py-24">
          <div className="mx-auto max-w-[960px]">
            <p className="font-[family-name:var(--font-mono)] text-2xs uppercase tracking-normal text-white/35">
              FAQ
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Choosing between evaluation tools
            </h2>
            <div className="mt-10 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {faqItems.map((item) => (
                <section key={item.question} className="py-6">
                  <h3 className="text-lg font-semibold tracking-tight text-white">
                    {item.question}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-white/55">
                    {item.answer}
                  </p>
                </section>
              ))}
            </div>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <TrackedLink
                href="/auth/login"
                ctaId="compare-hub.closing.start_free"
                intent="start_free"
                placement="closing"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-white px-6 py-3 text-sm font-medium text-[#060606] transition-colors hover:bg-white/90"
              >
                Run your first eval
                <ArrowRight className="size-4" />
              </TrackedLink>
              <Link
                href="/docs/getting-started/quickstart"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white"
              >
                Read quickstart
              </Link>
            </div>
          </div>
        </section>
      </CompareShell>
    </>
  );
}
