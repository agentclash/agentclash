import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DetailedComparisonSections } from "@/app/compare/_components/detailed-comparison";
import {
  AGENTCLASH_CRITERIA,
  COMPARISON_LAST_CHECKED,
  CRITERIA,
  DETAILED_COMPARISONS,
  absoluteSourceHref,
  comparisonRows,
  getDetailedComparison,
  isExternalSource,
  lastCheckedLabel,
  type ComparisonCell,
  type SourceLink,
} from "./comparison-details";
import {
  COMPARISON_COLUMNS,
  COMPETITORS,
  competitorFaq,
} from "./comparison-data";
import { HOME_FAQ } from "./home-faq";
import { PRICING_TIERS } from "./pricing-data";
import {
  buildPublicLlmsFull,
  buildPublicLlmsIndex,
  getAllPublicContent,
  resolvePublicContent,
} from "./public-content";
import { metadata as compareHubMetadata } from "@/app/compare/page";
import { generateMetadata as generateCompetitorMetadata } from "@/app/compare/[competitor]/page";

const WEB_ROOT = process.cwd();
const REQUIRED_CRITERIA = [
  "sandbox",
  "concurrency",
  "replay",
  "ciGating",
  "selfHost",
  "license",
  "price",
  "tracing",
] as const;

// Matches the "prompt eval tool" framing in its common spellings: "prompt eval
// tool", "prompt-eval platforms", "prompt-evaluation tools", "Prompt-Eval
// Platforms", and a bare "prompt eval" category tag.
const PROMPT_EVAL_LABEL =
  /prompt[- ](?:level[- ])?eval(?:uation)?s?(?: and [a-z-]+)?[- ](?:tool|platform|stack|framework)s?\b/i;

function promptEvalLabelsIn(text: string): string[] {
  return text.match(new RegExp(PROMPT_EVAL_LABEL.source, "gi")) ?? [];
}

function allCells(): Array<{ owner: string; key: string; cell: ComparisonCell }> {
  const cells: Array<{ owner: string; key: string; cell: ComparisonCell }> = [];
  for (const comparison of DETAILED_COMPARISONS) {
    for (const { key } of CRITERIA) {
      cells.push({ owner: comparison.name, key, cell: comparison.criteria[key] });
    }
  }
  return cells;
}

function isAgentClashSource(source: SourceLink): boolean {
  return (
    source.href === "/pricing" ||
    source.href.startsWith("/docs/") ||
    source.href.startsWith("https://github.com/agentclash/agentclash/")
  );
}

function docsFileExists(href: string): boolean {
  const slug = href.replace(/^\/docs\//, "");
  return fs.existsSync(path.join(WEB_ROOT, "content", "docs", `${slug}.mdx`));
}

describe("prompt eval label detector", () => {
  it.each([
    "Braintrust is a prompt eval tool",
    "AgentClash vs prompt-eval tools",
    "Best AI Agent Evaluation Tools: AgentClash vs Prompt-Eval Platforms",
    "prompt-evaluation tools like LangSmith",
    "differs from prompt-eval and observability stacks",
    "prompt evals platform",
    "prompt-level evaluation platform",
    "prompt evaluation platform",
  ])("flags %s", (text) => {
    expect(promptEvalLabelsIn(text).length).toBeGreaterThan(0);
  });

  it.each([
    "Prompt evaluation scores one call.",
    "the prompt_eval execution mode",
    "Prompt eval CLI commands",
    "observability tool",
  ])("does not flag %s", (text) => {
    expect(promptEvalLabelsIn(text)).toEqual([]);
  });
});

describe("detailed comparisons", () => {
  it("covers every competitor that has a /compare page", () => {
    expect(DETAILED_COMPARISONS.map((item) => item.name).sort()).toEqual(
      COMPETITORS.map((competitor) => competitor.name).sort(),
    );
  });

  it("dates each re-checked comparison with a real UTC day that is not in the future", () => {
    for (const { name, lastChecked } of DETAILED_COMPARISONS) {
      if (!lastChecked) continue;
      const parsed = new Date(`${lastChecked}T00:00:00Z`);
      expect(parsed.toISOString().slice(0, 10), name).toBe(lastChecked);
      expect(parsed.getTime(), name).toBeLessThanOrEqual(Date.now());
    }
  });

  it("tells readers which competitor products were retired, shut down or renamed", () => {
    const text = (name: string) => {
      const { intro, faq } = getDetailedComparison(name)!;
      return `${intro!.answer} ${faq.map((item) => `${item.question} ${item.answer}`).join(" ")}`;
    };
    expect(text("Patronus AI")).toMatch(/retired its LLM evaluation platform/);
    expect(text("OpenAI Evals")).toMatch(/shut down .*November 30, 2026/);
    expect(text("Galileo")).toMatch(/Splunk Agent Observability/);
  });

  it("maps every detailed comparison to an existing /compare page", () => {
    const names = COMPETITORS.map((competitor) => competitor.name);
    for (const comparison of DETAILED_COMPARISONS) {
      expect(names).toContain(comparison.name);
      expect(getDetailedComparison(comparison.name)).toBe(comparison);
    }
    expect(getDetailedComparison("Promptfoo")).toBeDefined();
  });

  it("includes the required criteria in display order", () => {
    const keys = CRITERIA.map((criterion) => criterion.key);
    expect(keys.slice(0, REQUIRED_CRITERIA.length)).toEqual([...REQUIRED_CRITERIA]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const criterion of CRITERIA) {
      expect(criterion.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("gives every competitor table cell text and at least one external source", () => {
    const cells = allCells();
    expect(cells).toHaveLength(DETAILED_COMPARISONS.length * CRITERIA.length);
    for (const { owner, key, cell } of cells) {
      expect(cell.text.trim().length, `${owner}.${key}`).toBeGreaterThan(2);
      expect(cell.sources.length, `${owner}.${key} has no source`).toBeGreaterThan(0);
      for (const source of cell.sources) {
        expect(isExternalSource(source.href), `${owner}.${key}: ${source.href}`).toBe(true);
        expect(source.href, `${owner}.${key} cites AgentClash`).not.toMatch(/agentclash/);
        expect(source.label.trim().length).toBeGreaterThan(0);
      }
      const hrefs = cell.sources.map((source) => source.href);
      expect(new Set(hrefs).size, `${owner}.${key} repeats a source`).toBe(hrefs.length);
    }
  });

  it("sources every summary and 'where the competitor is better' point externally", () => {
    for (const comparison of DETAILED_COMPARISONS) {
      const points = [comparison.summary.competitor, ...comparison.competitorBetter];
      expect(comparison.competitorBetter.length).toBeGreaterThanOrEqual(3);
      for (const point of points) {
        expect(
          point.sources.some((source) => isExternalSource(source.href) && !source.href.includes("agentclash")),
          `${comparison.name}: ${point.text}`,
        ).toBe(true);
      }
    }
  });

  it("sources every AgentClash claim from the docs, pricing page, or repository", () => {
    const points = [
      ...Object.values(AGENTCLASH_CRITERIA),
      ...DETAILED_COMPARISONS.flatMap((comparison) => [
        comparison.summary.agentclash,
        ...comparison.agentclashBetter,
      ]),
    ];
    for (const point of points) {
      expect(point.sources.length, point.text).toBeGreaterThan(0);
      expect(point.sources.some(isAgentClashSource), point.text).toBe(true);
    }
    for (const { key } of CRITERIA) {
      expect(AGENTCLASH_CRITERIA[key].text.trim().length).toBeGreaterThan(10);
    }
  });

  it("links only to docs pages that exist", () => {
    const hrefs = new Set<string>();
    const collect = (sources: SourceLink[]) =>
      sources.forEach((source) => hrefs.add(source.href));
    Object.values(AGENTCLASH_CRITERIA).forEach((cell) => collect(cell.sources));
    for (const comparison of DETAILED_COMPARISONS) {
      collect(comparison.summary.agentclash.sources);
      comparison.agentclashBetter.forEach((point) => collect(point.sources));
      comparison.competitorBetter.forEach((point) => collect(point.sources));
    }
    const docs = [...hrefs].filter((href) => href.startsWith("/docs/"));
    expect(docs.length).toBeGreaterThan(5);
    for (const href of docs) {
      expect(docsFileExists(href), href).toBe(true);
    }
  });

  it("keeps the claims about AgentClash consistent with pricing and sandbox facts", () => {
    expect(AGENTCLASH_CRITERIA.license.text).toContain("MIT");
    expect(AGENTCLASH_CRITERIA.price.text).toContain("$49/month");
    expect(AGENTCLASH_CRITERIA.price.text).toContain("$100/month");
    for (const { name, prices } of PRICING_TIERS.filter((tier) => ["Pro", "Team"].includes(tier.name))) {
      expect(AGENTCLASH_CRITERIA.price.text).toContain(
        `${name} ${prices.monthly.value}/month (${prices.yearly.value}/month billed annually)`,
      );
    }
    // Self-hosting must not read as if it needs E2B.
    expect(AGENTCLASH_CRITERIA.sandbox.text).toMatch(/Docker or Kubernetes/);
    expect(AGENTCLASH_CRITERIA.sandbox.text).toMatch(/no E2B account/);
  });

  it("has a 'where AgentClash is better' list and an FAQ per competitor", () => {
    for (const comparison of DETAILED_COMPARISONS) {
      expect(comparison.agentclashBetter.length).toBeGreaterThanOrEqual(3);
      expect(comparison.faq.length).toBeGreaterThanOrEqual(2);
      expect(comparison.faq[0].question).toContain(comparison.name);
      expect(competitorFaq(COMPETITORS.find((c) => c.name === comparison.name)!)).toBe(
        comparison.faq,
      );
    }
  });

  it("dates the comparison with a real UTC day that is not in the future", () => {
    expect(COMPARISON_LAST_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const parsed = new Date(`${COMPARISON_LAST_CHECKED}T00:00:00Z`);
    expect(parsed.toISOString().slice(0, 10)).toBe(COMPARISON_LAST_CHECKED);
    expect(parsed.getTime()).toBeLessThanOrEqual(Date.now());
    expect(lastCheckedLabel()).toBe(`Last checked ${COMPARISON_LAST_CHECKED} (UTC)`);
    expect(lastCheckedLabel("2026-01-02")).toBe("Last checked 2026-01-02 (UTC)");
  });

  it("makes site-relative sources absolute and leaves external ones alone", () => {
    expect(absoluteSourceHref("/pricing", "https://example.test")).toBe(
      "https://example.test/pricing",
    );
    expect(absoluteSourceHref("https://langfuse.com/pricing", "https://example.test")).toBe(
      "https://langfuse.com/pricing",
    );
    expect(isExternalSource("https://langfuse.com/docs")).toBe(true);
    expect(isExternalSource("http://langfuse.com/docs")).toBe(false);
    expect(isExternalSource("/docs/x")).toBe(false);
    expect(isExternalSource("https://localhost/x")).toBe(false);
  });
});

describe("compare surfaces drop the prompt-eval label", () => {
  it("never tags a competitor as prompt eval", () => {
    for (const comparison of DETAILED_COMPARISONS) {
      expect(comparison.category, comparison.name).not.toMatch(/prompt/i);
      expect(promptEvalLabelsIn(`${comparison.metaTitle} ${comparison.metaDescription}`)).toEqual([]);
    }
    for (const column of COMPARISON_COLUMNS) {
      expect(column.tag, column.name).not.toMatch(/prompt/i);
    }
    for (const competitor of COMPETITORS) {
      expect(competitor.tag, competitor.name).not.toMatch(/prompt[- ]eval/i);
      expect(promptEvalLabelsIn(competitor.whereItFits), competitor.name).toEqual([]);
      for (const item of competitorFaq(competitor)) {
        expect(promptEvalLabelsIn(`${item.question} ${item.answer}`), competitor.name).toEqual([]);
      }
    }
  });

  it("keeps per-competitor metadata free of the label", async () => {
    for (const competitor of COMPETITORS) {
      const metadata = await generateCompetitorMetadata({
        params: Promise.resolve({ competitor: competitor.slug }),
      });
      const text = `${String(metadata.title)} ${String(metadata.description)}`;
      expect(promptEvalLabelsIn(text), competitor.name).toEqual([]);
      expect(text).not.toMatch(/Prompt Evaluation/);
      expect(text).not.toMatch(/\ba [aeiou]/i);
      const detailed = getDetailedComparison(competitor.name);
      if (detailed) expect(metadata.title).toBe(detailed.metaTitle);
    }
  });

  it("describes the evaluation comparison and its covered tools in hub metadata", () => {
    const title = String(compareHubMetadata.title);
    const description = String(compareHubMetadata.description);
    // Search results cut titles off at about 60 characters.
    expect(title).toBe("Compare AI Agent Evaluation Tools | AgentClash");
    expect(title.length).toBeLessThanOrEqual(60);
    // The hub serves people comparing other tools, not people replacing AgentClash.
    expect(title).not.toMatch(/AgentClash Alternatives/i);
    expect(description).toMatch(/^Compare AgentClash/);
    const named = ["Promptfoo", "Braintrust", "LangSmith", "Maxim AI"];
    for (const name of named) expect(description).toContain(name);
    expect(description).toContain(`${COMPETITORS.length - named.length} other`);
    expect(description).toMatch(/LangSmith and Braintrust alternatives/);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(compareHubMetadata.openGraph?.title).toBe(title);
    expect(compareHubMetadata.openGraph?.description).toBe(description);
    expect(compareHubMetadata.twitter?.title).toBe(title);
    expect(compareHubMetadata.twitter?.description).toBe(description);
  });

  it("keeps the hub metadata free of the label", () => {
    const text = `${String(compareHubMetadata.title)} ${String(compareHubMetadata.description)}`;
    expect(promptEvalLabelsIn(text)).toEqual([]);
  });

  it("keeps llms.txt, llms-full.txt and the compare Markdown exports free of the label", () => {
    expect(promptEvalLabelsIn(buildPublicLlmsIndex())).toEqual([]);
    const llmsIndex = buildPublicLlmsIndex();
    for (const competitor of COMPETITORS) {
      expect(llmsIndex, competitor.slug).toContain(`/md/compare/${competitor.slug})`);
    }
    expect(promptEvalLabelsIn(buildPublicLlmsFull())).toEqual([]);
    const compareItems = getAllPublicContent().filter((item) =>
      item.canonicalPath.startsWith("/compare"),
    );
    // The hub, one page per competitor, and the Inspect AI vs Harbor vs Promptfoo page.
    expect(compareItems.length).toBe(COMPETITORS.length + 2);
    for (const item of compareItems) {
      expect(promptEvalLabelsIn(`${item.title} ${item.description}`), item.canonicalPath).toEqual([]);
      expect(promptEvalLabelsIn(item.renderMarkdown()), item.canonicalPath).toEqual([]);
    }
  }, 60_000);

  it("keeps the homepage FAQ free of the label", () => {
    const text = HOME_FAQ.map((item) => `${item.question} ${item.answer}`).join(" ");
    expect(promptEvalLabelsIn(text)).toEqual([]);
  });

  it.each([
    "src/app/compare/page.tsx",
    "src/app/compare/[competitor]/page.tsx",
    "src/app/landing.tsx",
    "src/app/enterprise/page.tsx",
    "src/lib/comparison-data.ts",
    "src/lib/blog-related-resources.ts",
    "src/lib/seo-pages/registry.ts",
    "content/blog/top-ai-agent-evaluation-tools-2026.mdx",
    "content/blog/agent-evaluation-vs-prompt-evaluation-braintrust.mdx",
    "content/blog/agentclash-vs-langsmith-braintrust-production.mdx",
    "content/blog/how-agentclash-scores-agent-trajectories.mdx",
    "content/blog/why-agentclash-races-agents-head-to-head.mdx",
    "content/blog/product-updates-june-2026.mdx",
    "src/app/platform/agent-evaluation/page.tsx",
    "src/app/platform/agent-regression-testing/page.tsx",
  ])("keeps %s free of the label", (file) => {
    const source = fs.readFileSync(path.join(WEB_ROOT, file), "utf8");
    expect(promptEvalLabelsIn(source)).toEqual([]);
    expect(source).not.toMatch(/Prompt eval \(e\.g\./);
    expect(source).not.toMatch(/scores prompts/);
  });
});

describe("detailed compare Markdown export", () => {
  it.each(DETAILED_COMPARISONS.map((comparison) => [comparison.name, comparison] as const))(
    "renders the sourced %s comparison",
    (_name, comparison) => {
      const competitor = COMPETITORS.find((item) => item.name === comparison.name)!;
      const item = resolvePublicContent(`/compare/${competitor.slug}`);
      expect(item).not.toBeNull();
      expect(item!.lastModified).toBe(comparison.lastChecked ?? COMPARISON_LAST_CHECKED);
      expect(item!.description).toBe(comparison.metaDescription);
      const markdown = item!.renderMarkdown("https://example.test");
      expect(markdown).toContain(`# AgentClash vs ${comparison.name}`);
      expect(markdown).toContain(lastCheckedLabel(comparison.lastChecked));
      expect(markdown).toContain(`## Where ${comparison.name} is better`);
      expect(markdown).toContain("## Where AgentClash is better");
      expect(markdown).toContain(`| Criterion | AgentClash | ${comparison.name} |`);
      for (const { label, competitor: cell } of comparisonRows(comparison)) {
        expect(markdown).toContain(`| ${label} |`);
        // The competitor's sources sit in the same row, in its last cell.
        const row = markdown.split("\n").find((line) => line.startsWith(`| ${label} |`))!;
        const lastCell = row.split(/(?<!\\)\|/).at(-2)!;
        expect(lastCell).toContain(cell.text.slice(0, 20));
        for (const source of cell.sources) {
          expect(lastCell).toContain(`](${source.href})`);
        }
      }
      // Site-relative AgentClash sources are made absolute.
      expect(markdown).toContain("](https://example.test/pricing)");
      expect(markdown).not.toMatch(/\]\(\//);
      for (const faq of comparison.faq) {
        expect(markdown).toContain(`### ${faq.question}`);
      }
      // Every table row has exactly four cell separators (three columns).
      const rows = markdown.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| ---"));
      for (const row of rows) {
        expect(row.replace(/\\\|/g, "").split("|").length - 1, row).toBe(4);
      }
    },
  );

  it.each(DETAILED_COMPARISONS.map((comparison) => [comparison.name, comparison] as const))(
    "lays out every %s section, point and FAQ answer in the Markdown export",
    (_name, comparison) => {
      const competitor = COMPETITORS.find((item) => item.name === comparison.name)!;
      const origin = "https://example.test";
      const markdown = resolvePublicContent(`/compare/${competitor.slug}`)!.renderMarkdown(origin);
      const lines = markdown.split("\n");
      expect(markdown).toContain(`# AgentClash vs ${comparison.name}`);
      expect(lines).toContain(comparison.intro?.answer ?? comparison.metaDescription);
      if (comparison.intro) {
        expect(lines).toContain(`**Pick ${comparison.name} if** ${comparison.intro.competitor}`);
        expect(lines).toContain(`**Pick AgentClash if** ${comparison.intro.agentclash}`);
      }
      expect(lines).toContain(`Source: ${origin}/compare/${competitor.slug}`);
      for (const heading of [
        "## What each tool is for",
        `## Where ${comparison.name} is better`,
        "## Where AgentClash is better",
        "## Criteria",
        "## Common questions",
      ]) {
        expect(markdown).toContain(`\n\n${heading}\n\n`);
      }
      expect(markdown).not.toContain("\n\n\n");
      expect(markdown).toContain(`\n**${comparison.name}.** ${comparison.summary.competitor.text} Source`);
      expect(markdown).toContain(`\n\n**AgentClash.** ${comparison.summary.agentclash.text} Source`);
      for (const point of [...comparison.competitorBetter, ...comparison.agentclashBetter]) {
        const label = point.sources.length === 1 ? "Source" : "Sources";
        const links = point.sources
          .map((source) => `[${source.label}](${absoluteSourceHref(source.href, origin)})`)
          .join(", ");
        expect(lines).toContain(`- ${point.text} ${label}: ${links}`);
      }
      expect(lines).toContain("| --- | --- | --- |");
      for (const faq of comparison.faq) {
        expect(markdown).toContain(`### ${faq.question}\n\n${faq.answer}`);
      }
      expect(markdown.endsWith(comparison.faq.at(-1)!.answer)).toBe(true);
    },
  );

  it("rejects source URLs that are not absolute https links", () => {
    expect(isExternalSource("ftp://x.example https://a.example")).toBe(false);
    expect(isExternalSource("https://example")).toBe(false);
    expect(isExternalSource("https://bad host.example/proof")).toBe(false);
    expect(isExternalSource("https://exa mple.com")).toBe(false);
    expect(isExternalSource("https://[::1/x")).toBe(false);
    expect(isExternalSource("https://docs.example.com/a?b=c#d")).toBe(true);
    // A space in the path still parses as a URL, so the guard has to catch it.
    expect(isExternalSource("https://docs.example.com/a b")).toBe(false);
    expect(isExternalSource("HTTPS://docs.example.com/")).toBe(false);
  });

  it("labels one source as Source and several as Sources", () => {
    const markdown = resolvePublicContent("/compare/agentclash-vs-harbor")!.renderMarkdown(
      "https://example.test",
    );
    // "Sandbox choice" cites one page; the Harbor summary cites three.
    expect(markdown).toMatch(
      /AgentClash supports E2B, Docker and Kubernetes\. Source: \[Harbor sandboxes\]\(https:\/\/docs\.harborframework\.com\/sandboxes\/pre-integrated-sandboxes\)/,
    );
    expect(markdown).toMatch(/Harbor Hub is the hosted version\. Sources: \[Harbor docs\]\(https:\/\/docs\.harborframework\.com\/\), \[Harbor README\]/);
    // A literal pipe inside a criteria cell is escaped so the table keeps three columns.
    expect(markdown).not.toMatch(/[^\\]\|[^ \n-]/);
  });
});

describe("detailed compare page HTML", () => {
  it.each(DETAILED_COMPARISONS.map((comparison) => [comparison.name, comparison] as const))(
    "renders a linked source in every %s table cell and both 'better' lists",
    (_name, comparison) => {
      const html = renderToStaticMarkup(
        createElement(DetailedComparisonSections, { comparison }),
      );
      const doc = new DOMParser().parseFromString(html, "text/html");
      const rows = [...doc.querySelector("table")!.querySelectorAll("tbody tr")];
      const expectedRows = comparisonRows(comparison);
      expect(rows).toHaveLength(expectedRows.length);
      rows.forEach((row, index) => {
        const { label, agentclash, competitor } = expectedRows[index];
        expect(row.querySelector("th")?.textContent).toBe(label);
        const [ours, theirs] = [...row.querySelectorAll("td")];
        const theirLinks = [...theirs.querySelectorAll("a")].map((a) => a.getAttribute("href"));
        expect(theirLinks).toEqual(competitor.sources.map((source) => source.href));
        for (const link of theirs.querySelectorAll("a")) {
          expect(link.getAttribute("target")).toBe("_blank");
          expect(link.getAttribute("rel")).toBe("noopener noreferrer");
        }
        expect(ours.querySelectorAll("a").length).toBe(agentclash.sources.length);
      });
      const headings = [...doc.querySelectorAll("h2")].map((h) => h.textContent);
      expect(headings).toContain(`Where ${comparison.name} is better`);
      expect(headings).toContain("Where AgentClash is better");
      expect(headings).toContain("What each tool is for");
      const items = [...doc.querySelectorAll("li")];
      expect(items).toHaveLength(
        comparison.competitorBetter.length +
          comparison.agentclashBetter.length +
          (comparison.together?.points.length ?? 0),
      );
      for (const item of items) {
        expect(item.querySelectorAll("a").length).toBeGreaterThan(0);
      }
      expect(doc.body.textContent).toContain(lastCheckedLabel(comparison.lastChecked));
      expect(doc.body.textContent).not.toContain("`");
    },
  );
});

describe("Langfuse comparison", () => {
  const comparison = getDetailedComparison("Langfuse")!;

  it("sources the extra table rows and the section on using both tools", () => {
    expect(comparison.extraCriteria!.map((row) => row.label)).toEqual(["Focus", "Trajectory scoring"]);
    for (const row of comparison.extraCriteria!) {
      expect(row.agentclash.sources.every(isAgentClashSource), row.label).toBe(true);
      expect(row.competitor.sources.length, row.label).toBeGreaterThan(0);
      expect(row.competitor.sources.every((source) => isExternalSource(source.href)), row.label).toBe(true);
    }
    for (const point of comparison.together!.points) {
      expect(point.sources.some(isAgentClashSource), point.text).toBe(true);
      expect(point.sources.some((source) => source.href.startsWith("https://langfuse.com/")), point.text).toBe(true);
    }
    for (const point of [...comparison.together!.points, ...comparison.extraCriteria!.map((row) => row.agentclash)]) {
      for (const { href } of point.sources.filter((source) => source.href.startsWith("/docs/"))) {
        expect(docsFileExists(href), href).toBe(true);
      }
    }
  });

  it("links agent regression testing and agent evals on the page and in the export", () => {
    const html = renderToStaticMarkup(createElement(DetailedComparisonSections, { comparison }));
    const markdown = resolvePublicContent("/compare/agentclash-vs-langfuse")!.renderMarkdown("https://example.test");
    expect(html).toContain("Using Langfuse and AgentClash together");
    expect(markdown).toContain("\n\n## Using Langfuse and AgentClash together\n\n");
    for (const path of ["/platform/agent-regression-testing", "/agent-evals"]) {
      expect(html).toContain(`href="${path}"`);
      expect(markdown).toContain(`](https://example.test${path})`);
    }
  });
});
