import { describe, expect, it, vi } from "vitest";
import { GET as getMarkdown } from "@/app/md/[[...path]]/route";
import sitemap from "@/app/sitemap";
import { getPostBySlug } from "@/lib/blog";
import {
  buildPublicLlmsIndex,
  PUBLIC_ORIGIN,
  resolvePublicContent,
} from "@/lib/public-content";

// Guides that answer buyer questions no tool owned in AI answers. Each opens
// with a vendor-neutral answer, then shows the AgentClash way and says when
// to pick something else.
const GUIDES = [
  {
    slug: "agent-worse-after-switching-gpt-to-claude",
    title: "My agent got worse after switching from GPT to Claude: how to tell",
  },
  {
    slug: "agent-passes-dev-fails-in-prod",
    title: "My agent passes in dev but randomly fails in prod: how to catch it before shipping",
  },
  {
    slug: "replay-agent-run-step-by-step",
    title: "How to replay an agent run step by step to see where it went wrong",
  },
  {
    slug: "write-benchmark-tool-using-agent",
    title: "How to write a benchmark for a tool-using agent",
  },
] as const;

function firstParagraph(content: string): string {
  const blocks = content.split(/\n\s*\n/).map((block) => block.trim());
  return blocks.find((block) => block.length > 0) ?? "";
}

function internalLinks(content: string): string[] {
  return [...content.matchAll(/\]\((\/[^)\s#]*)/g)].map((match) => match[1]);
}

describe("open-ground buyer guides", () => {
  it.each(GUIDES)("$slug loads with its title and team author", ({ slug, title }) => {
    const post = getPostBySlug(slug);
    expect(post).not.toBeNull();
    expect(post?.title).toBe(title);
    expect(post?.author).toBe("AgentClash");
    expect(post?.date).toBe("2026-12-07");
    expect(post?.description.length).toBeGreaterThan(50);
  });

  it.each(GUIDES)("$slug answers the question before naming the product", ({ slug }) => {
    const content = getPostBySlug(slug)?.content ?? "";
    const opening = firstParagraph(content);
    expect(opening).not.toMatch(/^#/);
    expect(opening).not.toMatch(/agentclash/i);
    const sentences = opening.split(/(?<=[.!?])\s+/).filter(Boolean);
    expect(sentences.length).toBeGreaterThanOrEqual(1);
    expect(sentences.length).toBeLessThanOrEqual(2);
  });

  it.each(GUIDES)("$slug has the product section and an honest alternatives section", ({ slug }) => {
    const content = getPostBySlug(slug)?.content ?? "";
    const productAt = content.indexOf("\n## The AgentClash way\n");
    const elseAt = content.indexOf("\n## When to use something else\n");
    expect(productAt).toBeGreaterThan(0);
    expect(elseAt).toBeGreaterThan(productAt);
    expect(content.slice(productAt)).toMatch(/```bash\nagentclash /);
  });

  it.each(GUIDES)("$slug links only to public pages that exist", ({ slug }) => {
    const links = internalLinks(getPostBySlug(slug)?.content ?? "");
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) {
      expect(resolvePublicContent(href), href).not.toBeNull();
    }
  });

  it.each(GUIDES)("$slug is in the sitemap, llms.txt and the markdown export", async ({ slug, title }) => {
    const item = resolvePublicContent(`/blog/${slug}`);
    expect(item).not.toBeNull();
    expect(item?.indexable).toBe(true);
    expect(item?.includeIn).toMatchObject({ sitemap: true, llms: true, llmsFull: true });
    expect(item?.markdownPath).toBe(`/md/blog/${slug}`);
    expect(buildPublicLlmsIndex()).toContain(`${PUBLIC_ORIGIN}/md/blog/${slug})`);

    expect(sitemap().map((entry) => entry.url)).toContain(`${PUBLIC_ORIGIN}/blog/${slug}`);

    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const md = await getMarkdown(new Request(`${PUBLIC_ORIGIN}/md/blog/${slug}`), {
      params: Promise.resolve({ path: ["blog", slug] }),
    });
    expect(md.status).toBe(200);
    expect(md.headers.get("content-type")).toContain("text/markdown");
    const body = await md.text();
    expect(body).toContain(title);
    expect(body).toContain("## The AgentClash way");
  });
});
