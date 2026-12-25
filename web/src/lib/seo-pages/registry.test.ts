import { describe, expect, it } from "vitest";
import {
  getAllSeoPagePaths,
  getSeoPageByPath,
  getSeoPagesByPrefix,
  SEO_PAGE_REGISTRY,
} from "./registry";

describe("SEO page registry", () => {
  it("registers every planned landing page path once", () => {
    const paths = getAllSeoPagePaths();
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(SEO_PAGE_REGISTRY.map((page) => page.path));
    expect(SEO_PAGE_REGISTRY.length).toBeGreaterThanOrEqual(26);
    // Tier-S category landings that must stay registered.
    expect(paths).toEqual(
      expect.arrayContaining([
        "/open-source-ai-agent-evaluation",
        "/agent-evals",
        "/llm-agent-evaluation",
        "/agent-evaluation-framework",
        "/ai-agent-testing",
        "/agent-trajectory-evaluation",
        "/ci-cd-agent-evaluation",
        "/ai-agent-benchmark",
        "/agent-reliability-benchmark",
        "/synthetic-data-generation-agents",
        "/agentic-self-instruct",
        "/trace-to-dataset",
        "/features/synthetic-dataset-generation",
        "/glossary/agentic-self-instruct",
      ]),
    );
  });

  it("groups use-case and feature routes by prefix", () => {
    expect(getSeoPagesByPrefix("/use-cases").map((page) => page.path)).toEqual([
      "/use-cases/coding-agent-evaluation",
      "/use-cases/research-agent-evaluation",
      "/use-cases/support-agent-evaluation",
    ]);
    expect(getSeoPagesByPrefix("/features").map((page) => page.path)).toEqual([
      "/features/agent-scorecards",
      "/features/agent-replay",
      "/features/challenge-packs",
      "/features/synthetic-dataset-generation",
    ]);
    expect(getSeoPagesByPrefix("/industries").map((page) => page.path)).toEqual([
      "/industries/banking",
      "/industries/insurance",
      "/industries/government",
    ]);
    expect(getSeoPagesByPrefix("/glossary").map((page) => page.path)).toEqual([
      "/glossary/agent-evaluation",
      "/glossary/challenge-pack",
      "/glossary/release-gate",
      "/glossary/agentic-self-instruct",
    ]);
  });

  it("includes canonical metadata fields for each page", () => {
    for (const page of SEO_PAGE_REGISTRY) {
      expect(getSeoPageByPath(page.path)).toBe(page);
      expect(page.pageTitle.length).toBeGreaterThan(10);
      expect(page.metaDescription.length).toBeGreaterThan(40);
      expect(page.faqItems.length).toBeGreaterThanOrEqual(3);
      expect(page.breadcrumbs.at(-1)?.url).toBe(page.path);
    }
  });

  it("uses collection index URLs for nested page breadcrumbs", () => {
    for (const page of getSeoPagesByPrefix("/use-cases")) {
      expect(page.breadcrumbs).toEqual([
        { name: "Home", url: "/" },
        { name: "Use cases", url: "/use-cases" },
        { name: expect.any(String), url: page.path },
      ]);
      expect(new Set(page.breadcrumbs.map((crumb) => crumb.url)).size).toBe(
        page.breadcrumbs.length,
      );
    }

    for (const page of getSeoPagesByPrefix("/features")) {
      expect(page.breadcrumbs).toEqual([
        { name: "Home", url: "/" },
        { name: "Features", url: "/features" },
        { name: expect.any(String), url: page.path },
      ]);
      expect(new Set(page.breadcrumbs.map((crumb) => crumb.url)).size).toBe(
        page.breadcrumbs.length,
      );
    }

    for (const page of getSeoPagesByPrefix("/industries")) {
      expect(page.breadcrumbs).toEqual([
        { name: "Home", url: "/" },
        { name: "Industries", url: "/industries" },
        { name: expect.any(String), url: page.path },
      ]);
      expect(new Set(page.breadcrumbs.map((crumb) => crumb.url)).size).toBe(
        page.breadcrumbs.length,
      );
    }

    for (const page of getSeoPagesByPrefix("/glossary")) {
      expect(page.breadcrumbs).toEqual([
        { name: "Home", url: "/" },
        { name: "Glossary", url: "/glossary" },
        { name: expect.any(String), url: page.path },
      ]);
      expect(new Set(page.breadcrumbs.map((crumb) => crumb.url)).size).toBe(
        page.breadcrumbs.length,
      );
    }
  });

  it("adds hub links to /compare and peer SEO pages without self-links", () => {
    for (const page of SEO_PAGE_REGISTRY) {
      const hrefs = page.relatedLinks.map((link) => link.href);
      expect(hrefs).toContain("/compare");
      expect(hrefs).not.toContain(page.path);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
  });

  it("titles the open source page after its H1", () => {
    const page = getSeoPageByPath("/open-source-ai-agent-evaluation")!;
    expect(page.pageTitle.toLowerCase()).toBe(`${page.h1} - AgentClash`.toLowerCase());
    expect(page.pageTitle.length).toBeLessThanOrEqual(60);
    expect(page.metaDescription).toMatch(/^Open source AI agent evaluation/);
    expect(page.metaDescription.length).toBeLessThanOrEqual(155);
  });

  it("includes SEO hub links on S-tier landing pages", () => {
    expect(getSeoPageByPath("/agent-evals")?.relatedLinks.length).toBeGreaterThan(
      3,
    );
  });
});
