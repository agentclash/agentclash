import { describe, expect, it } from "vitest";
import { getPostBySlug } from "./blog";
import { getAllDocSlugs, getDocBySlug } from "./docs";

// Bing Webmaster Tools flagged these pages for meta descriptions that were too
// short (it recommends 150-160 characters). Keep them in that band so search
// snippets carry enough context without being truncated.
const MIN = 150;
const MAX = 160;

const DOC_SLUGS = [
  ["reference", "cli"],
  ["reference", "config"],
  ["guides", "interpret-results"],
  ["fleet", "cli-evalset"],
  ["fleet", "matrix-and-warehouse"],
  ["agent-skills"],
];

describe("meta descriptions flagged as too short", () => {
  it.each(DOC_SLUGS.map((slug) => [slug.join("/"), slug] as const))(
    "/docs/%s has a 150-160 character description",
    (_label, slug) => {
      const doc = getDocBySlug(slug);
      expect(doc).not.toBeNull();
      const length = doc!.description.length;
      expect(length).toBeGreaterThanOrEqual(MIN);
      expect(length).toBeLessThanOrEqual(MAX);
    },
  );

  it("/blog/why-we-built-agentclash has a 150-160 character description", () => {
    const post = getPostBySlug("why-we-built-agentclash");
    expect(post).not.toBeNull();
    expect(post!.description.length).toBeGreaterThanOrEqual(MIN);
    expect(post!.description.length).toBeLessThanOrEqual(MAX);
  });

  it("/blog/top-ai-agent-evaluation-tools-2026 keeps a title and description that fit a search result", () => {
    const post = getPostBySlug("top-ai-agent-evaluation-tools-2026");
    expect(post).not.toBeNull();
    // The page title adds a 13-character brand suffix.
    expect(post!.title.length).toBeLessThanOrEqual(48);
    expect(post!.description.length).toBeGreaterThanOrEqual(120);
    expect(post!.description.length).toBeLessThanOrEqual(155);
  });

  // An unquoted frontmatter value containing ": " is invalid YAML and makes the
  // page fail to load. Check that every docs page still loads with a string
  // description.
  it("loads every docs page with a non-empty string description", () => {
    const broken = getAllDocSlugs()
      .map((slug) => ({ slug: slug.join("/"), doc: getDocBySlug(slug) }))
      .filter(
        ({ doc }) =>
          !doc || typeof doc.description !== "string" || doc.description.trim() === "",
      )
      .map(({ slug }) => slug);
    expect(broken).toEqual([]);
  });

  it("keeps the descriptions free of prompt-eval framing", () => {
    const texts = [
      ...DOC_SLUGS.map((slug) => getDocBySlug(slug)!.description),
      getPostBySlug("why-we-built-agentclash")!.description,
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/prompt[- ](?:level[- ])?eval/i);
    }
  });
});
