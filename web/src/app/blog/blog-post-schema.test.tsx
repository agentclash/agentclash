import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SITE_URL } from "@/components/marketing/json-ld";
import { getPostBySlug } from "@/lib/blog";
import BlogPostPage, { generateMetadata } from "./[slug]/page";

vi.mock("@/components/marketing/marketing-shell", () => ({
  MarketingShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/marketing/research-audience-cta", () => ({
  ResearchAudienceCTA: () => <div data-testid="research-audience-cta" />,
}));

vi.mock("next-mdx-remote/rsc", () => ({
  MDXRemote: ({ source }: { source: string }) => <div>{source}</div>,
}));

vi.mock("@/lib/blog", () => ({
  getAllSlugs: vi.fn(() => ["fixture-post"]),
  getPostBySlug: vi.fn(() => ({
    slug: "fixture-post",
    title: "Fixture Post",
    date: "2026-05-08",
    dateModified: "2026-06-01",
    description: "Fixture description.",
    author: "AgentClash",
    content: "Fixture content.",
  })),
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

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
});

describe("blog post structured data", () => {
  it("exposes the modification date in article metadata", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "fixture-post" }) });
    expect(metadata.openGraph).toMatchObject({ publishedTime: "2026-05-08", modifiedTime: "2026-06-01" });
  });

  it("renders breadcrumb and BlogPosting JSON-LD", async () => {
    const page = await BlogPostPage({
      params: Promise.resolve({ slug: "fixture-post" }),
    });

    render(page);

    expect(container?.querySelector("header")?.textContent).toContain("Updated 2026-06-01");
    const script = container?.querySelector<HTMLScriptElement>(
      "#agentclash-blog-fixture-post-schema",
    );
    expect(script?.type).toBe("application/ld+json");

    const jsonLd = JSON.parse(script?.textContent ?? "[]") as Array<
      Record<string, unknown>
    >;

    expect(jsonLd.map((item) => item["@type"])).toEqual([
      "BreadcrumbList",
      "BlogPosting",
    ]);
    expect(jsonLd[0]).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: `${SITE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: `${SITE_URL}/blog`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "Fixture Post",
          item: `${SITE_URL}/blog/fixture-post`,
        },
      ],
    });
    expect(jsonLd[1]).toMatchObject({
      "@type": "BlogPosting",
      headline: "Fixture Post",
      description: "Fixture description.",
      url: `${SITE_URL}/blog/fixture-post`,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `${SITE_URL}/blog/fixture-post`,
        url: `${SITE_URL}/blog/fixture-post`,
      },
      image: {
        "@type": "ImageObject",
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
      },
      datePublished: "2026-05-08",
      dateModified: "2026-06-01",
      author: {
        "@type": "Person",
        name: "AgentClash",
      },
      publisher: {
        "@type": "Organization",
        name: "AgentClash",
      },
    });
  });

  it.each([undefined, "2026-05-08"])("omits a redundant update and extracts only visible FAQ answers (modified %s)", async (dateModified) => {
    const fixture = getPostBySlug("fixture-post")!;
    vi.mocked(getPostBySlug).mockReturnValueOnce({
      ...fixture,
      dateModified,
      content: [
        "## FAQ", "### First question?", "Read the [guide](/docs).", "Another paragraph.",
        "### Second question?", "Run `eval`.", "## Sources", "Excluded from the answer.",
      ].join("\n\n"),
    });
    render(await BlogPostPage({ params: Promise.resolve({ slug: fixture.slug }) }));

    expect(container?.querySelector("header")?.textContent).not.toContain("Updated");
    const schemas = JSON.parse(container!.querySelector("script")!.textContent!);
    expect(schemas.find((schema: Record<string, unknown>) => schema["@type"] === "FAQPage")).toMatchObject({
      mainEntity: [
        { name: "First question?", acceptedAnswer: { text: "Read the guide. Another paragraph." } },
        { name: "Second question?", acceptedAnswer: { text: "Run eval." } },
      ],
    });
  });
});
