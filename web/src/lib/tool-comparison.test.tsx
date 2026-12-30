import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ComparePage from "@/app/compare/page";
import CompareCompetitorPage from "@/app/compare/[competitor]/page";
import ToolComparisonPage, {
  metadata,
} from "@/app/compare/inspect-ai-vs-harbor-vs-promptfoo/page";
import sitemap from "@/app/sitemap";
import { COMPETITORS } from "./comparison-data";
import { isExternalSource, lastCheckedLabel } from "./comparison-details";
import { PUBLIC_ORIGIN, buildPublicLlmsIndex, resolvePublicContent } from "./public-content";
import {
  TOOL_COMPARISON,
  TOOL_COMPARISON_LINKS,
  TOOL_COMPARISON_TOOLS,
  isToolComparisonMember,
} from "./tool-comparison";

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");
const doc = parse(renderToStaticMarkup(<ToolComparisonPage />));
const { path, rows, faq } = TOOL_COMPARISON;

describe("Inspect AI vs Harbor vs Promptfoo", () => {
  it("fits its title and description in a search result", () => {
    expect(metadata.alternates).toMatchObject({ canonical: path });
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeGreaterThanOrEqual(120);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  });

  it("sources every cell and summary from the tool's own site or repository", () => {
    const hosts = {
      "Inspect AI": /^https:\/\/(inspect\.aisi\.org\.uk|github\.com\/UKGovernmentBEIS)\//,
      Harbor: /^https:\/\/((docs|hub)\.harborframework\.com|github\.com\/harbor-framework)\//,
      Promptfoo: /^https:\/\/(www\.promptfoo\.dev|github\.com\/promptfoo)\//,
    };
    for (const tool of TOOL_COMPARISON_TOOLS) {
      const points = [TOOL_COMPARISON.summaries[tool], ...rows.map((row) => row.cells[tool])];
      for (const point of points) {
        expect(point.sources.length, point.text).toBeGreaterThan(0);
        for (const { href } of point.sources) {
          expect(isExternalSource(href), href).toBe(true);
          expect(href).toMatch(hosts[tool]);
        }
      }
    }
  });

  it("dates the check with a real day that is not in the future", () => {
    const parsed = new Date(`${TOOL_COMPARISON.lastChecked}T00:00:00Z`);
    expect(parsed.toISOString().slice(0, 10)).toBe(TOOL_COMPARISON.lastChecked);
    expect(parsed.getTime()).toBeLessThanOrEqual(Date.now());
    expect(doc.body.textContent).toContain(lastCheckedLabel(TOOL_COMPARISON.lastChecked));
  });

  it("renders the picks, the table and the FAQ as text", () => {
    expect(doc.querySelector("h1")?.textContent).toBe(TOOL_COMPARISON.name);
    for (const tool of TOOL_COMPARISON_TOOLS) {
      expect(doc.body.textContent).toContain(`Pick ${tool} if ${TOOL_COMPARISON.pickIf[tool]}`);
    }
    const bodyRows = [...doc.querySelectorAll("table tbody tr")];
    expect(bodyRows.map((row) => row.querySelector("th")?.textContent)).toEqual(
      rows.map((row) => row.label),
    );
    for (const row of bodyRows) expect(row.querySelectorAll("td")).toHaveLength(3);

    const schemas = JSON.parse(
      doc.querySelector('script[type="application/ld+json"]')!.textContent!,
    ) as Array<Record<string, unknown>>;
    expect(schemas.map((schema) => schema["@type"])).toEqual([
      "BreadcrumbList",
      "FAQPage",
      "WebPage",
    ]);
    const visible = [...doc.querySelectorAll("h3 + p")].map((node) => node.textContent);
    const questions = schemas[1].mainEntity as Array<{ acceptedAnswer: { text: string } }>;
    expect(questions).toHaveLength(faq.length);
    for (const item of questions) expect(visible).toContain(item.acceptedAnswer.text);
  });

  it("exports the same content as Markdown", () => {
    const item = resolvePublicContent(path)!;
    expect(item.lastModified).toBe(TOOL_COMPARISON.lastChecked);
    const markdown = item.renderMarkdown("https://example.test");
    const table = markdown.split("\n").filter((line) => line.startsWith("| "));
    expect(table).toHaveLength(rows.length + 2);
    for (const line of table) expect(line.replace(/\\\|/g, "").split("|")).toHaveLength(6);
    for (const item of faq) expect(markdown).toContain(`### ${item.question}\n\n${item.answer}`);
    expect(markdown).not.toContain("\n\n\n");
    expect(markdown).not.toMatch(/\]\(\//);
  });

  it("is in the sitemap and llms.txt", () => {
    const entry = sitemap().find((item) => item.url === `${PUBLIC_ORIGIN}${path}`);
    expect(entry?.lastModified).toEqual(new Date(TOOL_COMPARISON.lastChecked));
    expect(buildPublicLlmsIndex()).toContain(`/md${path})`);
  });

  it("is linked from the hub and only the three matching two-way pages", async () => {
    const link = `a[href="${path}"]`;
    expect(parse(renderToStaticMarkup(<ComparePage />)).querySelector(link)).not.toBeNull();
    expect(resolvePublicContent("/compare")!.renderMarkdown()).toContain(`/md${path})`);
    for (const { name, slug } of COMPETITORS) {
      const page = await CompareCompetitorPage({ params: Promise.resolve({ competitor: slug }) });
      const linked = parse(renderToStaticMarkup(page)).querySelector(link) !== null;
      expect(linked, name).toBe(isToolComparisonMember(name));
    }
    expect(COMPETITORS.filter((item) => isToolComparisonMember(item.name))).toHaveLength(3);
  });

  it("links to pages that exist", () => {
    for (const { href } of TOOL_COMPARISON_LINKS) {
      expect(resolvePublicContent(href), href).not.toBeNull();
      expect(doc.querySelector(`a[href="${href}"]`), href).not.toBeNull();
    }
  });
});
