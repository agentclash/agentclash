import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeoLandingPage } from "@/components/marketing/seo-landing-page";
import { createSeoPageMetadata } from "@/lib/seo-pages/factory";
import { getSeoPageByPath, SEO_PAGE_REGISTRY } from "@/lib/seo-pages";
import { FactualPage, factualMetadata } from "@/components/marketing/factual-page";
import { FACTUAL_PAGES } from "@/lib/factual-pages";
import { resolvePublicContent } from "@/lib/public-content";

vi.mock("@/components/marketing/marketing-shell", () => ({
  MarketingShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function render(element: React.ReactElement) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(element);
  });
}

function getJsonLd(id: string) {
  const script = container?.querySelector<HTMLScriptElement>(`#${id}`);
  expect(script?.type).toBe("application/ld+json");
  return JSON.parse(script?.textContent ?? "[]") as Array<Record<string, unknown>>;
}

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
});

describe("SEO landing pages", () => {
  it("emits structured data for a tier-S page", () => {
    const config = getSeoPageByPath("/agent-evals");
    expect(config).toBeDefined();
    render(<SeoLandingPage config={config!} />);

    const jsonLd = getJsonLd("agentclash-agent-evals-schema");
    expect(jsonLd.map((item) => item["@type"])).toEqual([
      "BreadcrumbList",
      "FAQPage",
      "SoftwareApplication",
    ]);
  });

  it("renders the page-specific example, limitation and section headings", () => {
    const config = getSeoPageByPath("/agent-evals")!;
    render(<SeoLandingPage config={config} />);
    expect(container?.textContent).toContain(config.editorial.example);
    expect(container?.textContent).toContain(config.editorial.limitation);
    expect([...container!.querySelectorAll("h2")].map((node) => node.textContent)).toContain(config.proofSectionTitle);
    expect(container?.textContent).toContain("illustrative example");
  });

  it("answers how to compare coding agents before the rest of the page", () => {
    const config = getSeoPageByPath("/use-cases/coding-agent-evaluation")!;
    render(<SeoLandingPage config={config} />);

    const headings = [...container!.querySelectorAll("h2")].map((node) => node.textContent);
    expect(headings.slice(0, 2)).toEqual([config.answer!.title, config.checklist!.title]);
    const rows = [...container!.querySelectorAll("tbody tr")];
    expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual(
      expect.arrayContaining(["Same repo", "Same task", "Same budget", "Replay", "pass^k"]),
    );
    for (const row of rows) expect(row.querySelector("a")?.getAttribute("href")).toMatch(/^\//);

    const faq = getJsonLd("agentclash-coding-agent-evaluation-schema").find(
      (item) => item["@type"] === "FAQPage",
    )!;
    expect(faq.mainEntity).toHaveLength(config.faqItems.length);

    const markdown = resolvePublicContent(config.path)!.renderMarkdown("https://example.test");
    expect(markdown).toContain(`## ${config.answer!.title}`);
    for (const row of config.checklist!.rows) expect(markdown).toContain(`| ${row.check} |`);
    expect(markdown).not.toMatch(/\]\(\//);
    expect(`${markdown} ${config.pageTitle} ${config.metaDescription}`).not.toContain("—");
  });

  it("adds no answer or checklist section to pages that do not define one", () => {
    render(<SeoLandingPage config={getSeoPageByPath("/agent-evals")!} />);
    expect(container?.textContent).not.toContain("Short answer");
    expect(container?.querySelector("table")).toBeNull();
  });

  it("renders each page's distinct editorial content", () => {
    for (const config of SEO_PAGE_REGISTRY) {
      render(<SeoLandingPage config={config} />);
      expect(container?.textContent, config.path).toContain(config.editorial.title);
      expect(container?.textContent, config.path).toContain(config.editorial.example);
      expect(container?.textContent, config.path).toContain(config.editorial.limitation);
      act(() => root?.unmount());
      container?.remove();
      root = null;
      container = null;
    }
  });

  it("defines trajectory evaluation and renders the step checks as a table", () => {
    const config = getSeoPageByPath("/agent-trajectory-evaluation")!;
    render(<SeoLandingPage config={config} />);

    expect(container?.querySelector("h1")?.textContent).toBe("Evaluate agent trajectories and tool calls");
    expect(config.heroDescription).toMatch(/scores the steps and tool calls an agent took, not only its final answer\./);
    const rows = [...container!.querySelectorAll("tbody tr")];
    expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual([
      "Tool choice",
      "Arguments",
      "Order",
      "Errors",
      "Recovery",
      "Cost and latency",
    ]);
    for (const row of rows) expect(row.querySelector("a")?.getAttribute("href")).toMatch(/^\//);

    const hrefs = config.relatedLinks.map((link) => link.href);
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/agent-evals",
        "/blog/how-agentclash-scores-agent-trajectories",
        "/blog/top-ai-agent-evaluation-tools-2026",
        "/docs/concepts/replay-and-scorecards",
        "/platform/agent-regression-testing",
      ]),
    );
    expect(config.faqItems.map((item) => item.question)).toContain(
      "Which LLM evaluation platforms let me evaluate individual agent steps and tool calls?",
    );

    const markdown = resolvePublicContent(config.path)!.renderMarkdown("https://example.test");
    for (const row of config.stepChecks!.rows) expect(markdown).toContain(`| ${row.step} |`);
    expect(markdown).not.toMatch(/\]\(\//);
  });

  it("renders the step-check table only on pages that define one", () => {
    for (const config of SEO_PAGE_REGISTRY.filter((page) => !page.stepChecks)) {
      expect(resolvePublicContent(config.path)!.renderMarkdown(), config.path).not.toContain("| Step check |");
    }
  });

  it.each(["/agent-evals", "/features/agent-replay"])("links %s to trajectory evaluation", (path) => {
    expect(getSeoPageByPath(path)!.relatedLinks.map((link) => link.href)).toContain(
      "/agent-trajectory-evaluation",
    );
  });

  it.each(Object.values(FACTUAL_PAGES))("renders $path with matching Markdown and canonical metadata", (page) => {
    render(<FactualPage page={page} />);
    const markdown = resolvePublicContent(page.path)?.renderMarkdown();
    for (const section of page.sections) {
      expect(container?.textContent).toContain(section.body);
      expect(markdown).toContain(section.body);
    }
    expect(factualMetadata(page).alternates?.canonical).toBe(page.path);
    expect(container?.querySelector('[type="application/ld+json"]')).toBeNull();
  });

  it("locks canonical metadata for a feature page", () => {
    const config = getSeoPageByPath("/features/challenge-packs");
    expect(config).toBeDefined();

    expect(createSeoPageMetadata(config!)).toMatchObject({
      alternates: {
        canonical: "/features/challenge-packs",
      },
      openGraph: {
        url: "/features/challenge-packs",
      },
    });
  });
});
