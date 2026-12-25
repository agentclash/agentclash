import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ComparePage from "@/app/compare/page";
import { COMPETITORS } from "./comparison-data";
import { ALTERNATIVES, HUB_ANSWER, HUB_FAQ, HUB_ROWS, HUB_TABLE, alternativeHref } from "./comparison-hub";
import { resolvePublicContent } from "./public-content";

const doc = new DOMParser().parseFromString(renderToStaticMarkup(<ComparePage />), "text/html");

describe("compare hub", () => {
  it("opens with the short answer, then a table with every comparison", () => {
    const headings = [...doc.querySelectorAll("h2")].map((node) => node.textContent);
    expect(headings.slice(0, 4)).toEqual([
      HUB_ANSWER.title,
      HUB_TABLE.title,
      "LangSmith alternatives",
      "Braintrust alternatives",
    ]);
    expect(HUB_ROWS.map((row) => row.slug)).toEqual(COMPETITORS.map((item) => item.slug));
    const links = [...doc.querySelector("table")!.querySelectorAll("tbody th a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(links).toEqual(COMPETITORS.map((item) => `/compare/${item.slug}`));
  });

  it("fills every table cell without em dashes", () => {
    for (const row of HUB_ROWS) {
      for (const [key, value] of Object.entries(row)) {
        expect(value.trim().length, `${row.name}.${key}`).toBeGreaterThan(2);
        expect(value, `${row.name}.${key}`).not.toContain("—");
      }
    }
  });

  it("never lists a tool as an alternative to itself and says what AgentClash does not do", () => {
    for (const list of ALTERNATIVES) {
      const names = list.options.map((option) => option.name);
      expect(names).not.toContain(list.title.replace(" alternatives", ""));
      expect(new Set(names).size).toBe(names.length);
      for (const name of names) {
        const href = alternativeHref(name);
        expect(resolvePublicContent(href), href).not.toBeNull();
        expect(doc.querySelector(`#${list.id} a[href="${href}"]`), href).not.toBeNull();
      }
      expect(list.options.find((option) => option.name === "AgentClash")?.reason).toContain(
        "does not trace production traffic",
      );
    }
  });

  it("shows every FAQ answer that the structured data contains", () => {
    const schema = JSON.parse(
      doc.querySelector("#agentclash-compare-hub-schema")!.textContent!,
    ) as Array<Record<string, unknown>>;
    const faq = schema.find((item) => item["@type"] === "FAQPage")!.mainEntity as Array<{
      name: string;
      acceptedAnswer: { text: string };
    }>;
    expect(faq.map((item) => item.name)).toEqual(
      expect.arrayContaining(HUB_FAQ.map((item) => item.question)),
    );
    const visible = [...doc.querySelectorAll("h3 + p")].map((node) => node.textContent);
    for (const item of faq) expect(visible).toContain(item.acceptedAnswer.text);
  });

  it("exports the same table and alternatives as Markdown", () => {
    const markdown = resolvePublicContent("/compare")!.renderMarkdown("https://example.test");
    for (const row of HUB_ROWS) {
      expect(markdown).toContain(`| [${row.name}](https://example.test/md/compare/${row.slug}) | ${row.category} |`);
    }
    for (const list of ALTERNATIVES) expect(markdown).toContain(`## ${list.title}\n\n${list.intro}`);
    expect(markdown).not.toContain("\n\n\n");
  });
});
