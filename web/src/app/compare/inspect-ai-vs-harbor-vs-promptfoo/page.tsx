import type { Metadata } from "next";
import Link from "next/link";
import {
  JsonLd,
  SITE_URL,
  breadcrumbSchema,
  faqSchema,
} from "@/components/marketing/json-ld";
import { lastCheckedLabel } from "@/lib/comparison-details";
import { markdownAlternate, ogImageUrl } from "@/lib/seo";
import {
  TOOL_COMPARISON,
  TOOL_COMPARISON_LINKS,
  TOOL_COMPARISON_TOOLS,
} from "@/lib/tool-comparison";
import { CompareShell } from "../_components/compare-shell";
import { InlineText, Sources } from "../_components/detailed-comparison";

const { path, name, metaTitle, metaDescription, lastChecked } = TOOL_COMPARISON;
const SOCIAL_IMAGE = ogImageUrl({
  title: name,
  subtitle: "Test format, sandboxes, CI gates, license and price",
  kind: "Compare",
});
const LINK_CLASS =
  "text-white/80 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white";

export const metadata: Metadata = {
  title: metaTitle,
  description: metaDescription,
  alternates: { canonical: path, types: markdownAlternate(path) },
  openGraph: {
    title: metaTitle,
    description: metaDescription,
    url: path,
    type: "website",
    locale: "en_US",
    siteName: "AgentClash",
    images: [{ url: SOCIAL_IMAGE, width: 1200, height: 630, alt: metaTitle }],
  },
  twitter: {
    card: "summary_large_image",
    title: metaTitle,
    description: metaDescription,
    images: [{ url: SOCIAL_IMAGE, alt: metaTitle }],
  },
};

export default function ToolComparisonPage() {
  return (
    <>
      <JsonLd
        id="agentclash-compare-inspect-ai-vs-harbor-vs-promptfoo-schema"
        data={[
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Compare", url: "/compare" },
            { name, url: path },
          ]),
          faqSchema(
            TOOL_COMPARISON.faq.map((item) => ({
              ...item,
              answer: item.answer.replace(/`/g, ""),
            })),
          ),
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: metaTitle,
            description: metaDescription,
            url: `${SITE_URL}${path}`,
            dateModified: lastChecked,
          },
        ]}
      />
      <CompareShell>
        <section className="px-6 py-20 sm:px-12 sm:py-24">
          <div className="mx-auto max-w-[1080px]">
            <nav className="flex flex-wrap items-center gap-2 text-xs text-white/35">
              <Link href="/" className="transition-colors hover:text-white/70">
                Home
              </Link>
              <span>/</span>
              <Link href="/compare" className="transition-colors hover:text-white/70">
                Compare
              </Link>
              <span>/</span>
              <span>{name}</span>
            </nav>
            <h1 className="mt-10 font-sans text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl">
              {name}
            </h1>
            <div className="mt-8 max-w-[76ch] text-base leading-8 text-white/70 sm:text-lg">
              <p>{TOOL_COMPARISON.intro}</p>
              {TOOL_COMPARISON_TOOLS.map((tool) => (
                <p key={tool} className="mt-4">
                  <strong className="text-white">Pick {tool} if</strong>{" "}
                  {TOOL_COMPARISON.pickIf[tool]}
                </p>
              ))}
            </div>
            <p className="mt-6 max-w-[76ch] text-sm leading-7 text-white/55">
              {TOOL_COMPARISON.harborNote}
            </p>
            <p className="mt-4 text-sm text-white/45">
              <time dateTime={lastChecked}>{lastCheckedLabel(lastChecked)}</time>
            </p>
          </div>
        </section>

        <section className="border-y border-white/[0.06] px-6 py-16 sm:px-12">
          <div className="mx-auto max-w-[1080px]">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Side by side
            </h2>
            <p className="mt-3 max-w-[70ch] text-sm leading-7 text-white/55">
              Each cell links the project page it comes from.
            </p>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.14]">
                    <th
                      scope="col"
                      className="w-[16%] py-4 pr-4 text-2xs font-medium uppercase tracking-[0.16em] text-white/40"
                    >
                      Criterion
                    </th>
                    {TOOL_COMPARISON_TOOLS.map((tool) => (
                      <th
                        key={tool}
                        scope="col"
                        className="w-[28%] px-3 py-4 text-sm font-semibold text-white"
                      >
                        {tool}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TOOL_COMPARISON.rows.map((row) => (
                    <tr key={row.label} className="border-b border-white/[0.06] align-top">
                      <th scope="row" className="py-5 pr-4 text-sm font-normal text-white/85">
                        {row.label}
                      </th>
                      {TOOL_COMPARISON_TOOLS.map((tool) => (
                        <td key={tool} className="px-3 py-5 text-sm leading-6 text-white/70">
                          <InlineText text={row.cells[tool].text} />
                          <Sources sources={row.cells[tool].sources} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="px-6 py-16 sm:px-12">
          <div className="mx-auto max-w-[1080px]">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              What each tool is for
            </h2>
            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              {TOOL_COMPARISON_TOOLS.map((tool) => (
                <div
                  key={tool}
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] p-6"
                >
                  <h3 className="text-lg font-semibold tracking-tight text-white">{tool}</h3>
                  <p className="mt-4 text-sm leading-7 text-white/65">
                    {TOOL_COMPARISON.summaries[tool].text}
                  </p>
                  <Sources sources={TOOL_COMPARISON.summaries[tool].sources} />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.06] px-6 py-16 sm:px-12 sm:py-24">
          <div className="mx-auto max-w-[960px]">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Common questions
            </h2>
            <div className="mt-10 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {TOOL_COMPARISON.faq.map((item) => (
                <section key={item.question} className="py-6">
                  <h3 className="text-lg font-semibold tracking-tight text-white">
                    {item.question}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-white/55">
                    <InlineText text={item.answer} />
                  </p>
                </section>
              ))}
            </div>
            <p className="mt-8 text-sm leading-7 text-white/55">
              AgentClash, which publishes this page, is a separate evaluation tool. We compare it
              with each of these on its own page:
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-7">
              {TOOL_COMPARISON_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={LINK_CLASS}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm leading-7 text-white/55">
              For more options, see{" "}
              <Link href="/blog/top-ai-agent-evaluation-tools-2026" className={LINK_CLASS}>
                14 AI agent evaluation tools compared
              </Link>{" "}
              or{" "}
              <Link href="/compare" className={LINK_CLASS}>
                all comparisons
              </Link>
              .
            </p>
          </div>
        </section>
      </CompareShell>
    </>
  );
}
