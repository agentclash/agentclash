import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./landing";
import AgentEvaluationPage from "./platform/agent-evaluation/page";
import DataSmithPage from "./platform/datasmith/page";
import ComparePage from "./compare/page";
import CompareCompetitorPage from "./compare/[competitor]/page";
import { SeoLandingPage } from "@/components/marketing/seo-landing-page";
import { COMPETITORS } from "@/lib/comparison-data";
import { getSeoPageByPath } from "@/lib/seo-pages";
import { getBlogRelatedResources } from "@/lib/blog-related-resources";
import { getPostBySlug } from "@/lib/blog";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { BenchmarksHubContent } from "@/components/marketing/benchmarks/benchmarks-hub-content";
import { MDXRemote } from "next-mdx-remote/rsc";
import { getDocBySlug } from "@/lib/docs";

vi.mock("@/components/marketing/track-box", () => ({ TrackBox: () => null }));
vi.mock("@/components/marketing/luminous-grid", () => ({ LuminousGrid: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

vi.mock("@/components/marketing/expanded-cards-block", () => ({ ExpandedCardsBlock: () => null }));

vi.mock("@lobehub/icons", () => Object.fromEntries(["Anthropic", "Gemini", "Mistral", "OpenAI", "OpenRouter", "XAI"].map((name) => [name, Object.assign(() => null, { Color: () => null })])));

vi.mock("@workos-inc/authkit-nextjs/components", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

function links(element: React.ReactElement) {
  const document = new DOMParser().parseFromString(renderToStaticMarkup(element), "text/html");
  return new Set(Array.from(document.querySelectorAll("a[href]"), (link) => link.getAttribute("href")));
}

describe("public navigation in initial HTML", () => {
  it("exposes collection, product and tool entry points on the homepage", () => {
    const hrefs = links(<HomePage />);
    for (const href of ["/features", "/use-cases", "/industries", "/glossary", "/platform/agent-evaluation", "/platform/datasmith", "/agent-opportunity", "/tryouts", "/publications"]) {
      expect(hrefs.has(href), href).toBe(true);
    }
  });

  it("connects related evaluation, data and publication content", () => {
    expect(links(<AgentEvaluationPage />).has("/ai-agent-testing")).toBe(true);
    expect(links(<DataSmithPage />).has("/trace-to-dataset")).toBe(true);
    expect(links(<BenchmarksHubContent published={[]} />).has("/publications")).toBe(true);
    expect(links(<BenchmarksHubContent published={[]} />).has("/blog/pass-at-k-vs-pass-power-k")).toBe(true);
    expect(links(<MarketingFooter />).has("/publications")).toBe(true);
  });

  it("links the evaluation tools guide from the pages that compare tools", async () => {
    const guide = "/blog/top-ai-agent-evaluation-tools-2026";
    expect(links(<HomePage />).has(guide)).toBe(true);
    expect(links(<MarketingFooter />).has(guide)).toBe(true);
    expect(links(<ComparePage />).has(guide)).toBe(true);
    // Every comparison shares one template, so the first and last cover it.
    for (const { slug } of [COMPETITORS[0], COMPETITORS.at(-1)!]) {
      const page = await CompareCompetitorPage({ params: Promise.resolve({ competitor: slug }) });
      expect(links(page).has(guide), slug).toBe(true);
    }
    for (const path of ["/agent-evals", "/use-cases/research-agent-evaluation", "/use-cases/support-agent-evaluation"]) {
      expect(links(<SeoLandingPage config={getSeoPageByPath(path)!} />).has(guide), path).toBe(true);
    }
    const versusPost = getPostBySlug("agentclash-vs-langsmith-braintrust-production")!;
    expect(versusPost.content).toContain(`](${guide})`);
    expect(getBlogRelatedResources(versusPost.slug).map((link) => link.href)).toContain(guide);
  }, 30_000);

  it("links the open source evaluation page from the homepage, compare hub, docs, guide and footer", async () => {
    const page = "/open-source-ai-agent-evaluation";
    expect(links(<HomePage />).has(page)).toBe(true);
    expect(links(<ComparePage />).has(page)).toBe(true);
    expect(links(<MarketingFooter />).has(page)).toBe(true);
    expect(links(await MDXRemote({ source: getDocBySlug([])!.content })).has(page)).toBe(true);
    expect(
      getBlogRelatedResources("top-ai-agent-evaluation-tools-2026").map((link) => link.href),
    ).toContain(page);
  });

  it("links from docs to both Vibe guides and resolves their destinations", async () => {
    const index = getDocBySlug([])!;
    const guide = getDocBySlug(["guides", "vibe-evals-existing-agent"]);
    const dataUse = getDocBySlug(["vibe-evals", "data-use"]);
    expect(guide).not.toBeNull();
    expect(dataUse).not.toBeNull();
    const indexLinks = links(await MDXRemote({ source: index.content }));
    expect(indexLinks.has("/docs/guides/vibe-evals-existing-agent")).toBe(true);
    expect(indexLinks.has("/docs/vibe-evals/data-use")).toBe(true);
    expect(links(await MDXRemote({ source: guide!.content })).has("/docs/vibe-evals/data-use")).toBe(true);
  });
});
