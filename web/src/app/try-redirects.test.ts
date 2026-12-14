// @vitest-environment node
// Initialize Next's server globals before loading its config test helper.
import "next/dist/server/node-environment-baseline";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { getAllPublicContent, PUBLIC_ORIGIN } from "@/lib/public-content";
import { TRY_CLI_DEMO_SLUGS } from "@/lib/try-cli/demo-slugs";
import nextConfig from "../../next.config";
import { GET as getLlmsIndex } from "./llms.txt/route";
import { GET as getMarkdown } from "./md/[[...path]]/route";
import sitemap from "./sitemap";

describe("retired Try CLI redirects", () => {
  it("declares permanent redirects for the root, nested paths, and legacy host", async () => {
    expect(await nextConfig.redirects?.()).toEqual(expect.arrayContaining([
      { source: "/try", destination: "/tryouts", permanent: true },
      { source: "/try/:path*", destination: "/tryouts", permanent: true },
      {
        source: "/:path*",
        has: [{ type: "host", value: "try\\.agentclash\\.dev" }],
        destination: `${PUBLIC_ORIGIN}/tryouts`,
        permanent: true,
      },
    ]));
  });

  it.each([
    "/try",
    "/try/",
    ...TRY_CLI_DEMO_SLUGS.map((slug) => `/try/${slug}`),
    "/try/codex/extra",
  ])("permanently redirects %s to Tryouts", async (pathname) => {
    const response = await unstable_getResponseFromNextConfig({
      url: `${PUBLIC_ORIGIN}${pathname}`,
      nextConfig,
    });

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${PUBLIC_ORIGIN}/tryouts`);
  });

  it.each([
    "/tryouts",
    "/tryouts?tryout=x",
    "/api/try/badge/codex",
    "/api/try/demos",
    "/md/try",
    "/md/try/codex",
    "/md/tryouts",
    "/md/docs",
  ])("leaves %s alone on the public host", async (pathname) => {
    const response = await unstable_getResponseFromNextConfig({
      url: `${PUBLIC_ORIGIN}${pathname}`,
      nextConfig,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it.each(["/", "/codex", "/try/codex"])("redirects legacy host path %s directly to the public site", async (pathname) => {
    const response = await unstable_getResponseFromNextConfig({
      url: `https://try.agentclash.dev${pathname}`,
      nextConfig,
    });

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${PUBLIC_ORIGIN}/tryouts`);
  });

  // The host matcher is a regex, so the dots must be escaped.
  it.each(["https://try-agentclash.dev/codex", "https://tryxagentclash.dev/"])("does not redirect lookalike host %s", async (url) => {
    const response = await unstable_getResponseFromNextConfig({ url, nextConfig });

    expect(response.headers.get("location")).toBeNull();
  });

  it("removes the legacy host rewrite", async () => {
    expect(await nextConfig.rewrites?.()).not.toContainEqual(expect.objectContaining({
      destination: "/try/:path*",
    }));
  });
});

describe("retired Try CLI discovery", () => {
  const retiredPath = /^\/(?:md\/)?try(?:\/|$)/;

  it("keeps Tryouts in the public content registry and sitemap and drops the old route family", () => {
    const registry = getAllPublicContent();
    const publicPaths = registry.map(({ canonicalPath }) => canonicalPath);
    const markdownPaths = registry.map(({ markdownPath }) => markdownPath);
    const sitemapPaths = sitemap().map(({ url }) => new URL(url).pathname);

    expect(publicPaths).toContain("/tryouts");
    expect(markdownPaths).toContain("/md/tryouts");
    expect(sitemapPaths).toContain("/tryouts");
    expect([...publicPaths, ...markdownPaths, ...sitemapPaths].filter((pathname) => retiredPath.test(pathname))).toEqual([]);
  });

  it("advertises Tryouts in llms.txt without listing retired URLs", async () => {
    const response = getLlmsIndex(new Request(`${PUBLIC_ORIGIN}/llms.txt`));
    const index = await response.text();

    expect(index).toContain(`${PUBLIC_ORIGIN}/md/tryouts`);
    expect(index).not.toMatch(/(?:^|[\s(])(?:https?:\/\/[^/\s)]+)?\/(?:md\/)?try(?=[/\s?#)`]|$)/m);
  });

  it.each([
    { path: ["try"], status: 404 },
    { path: ["try", "codex"], status: 404 },
    { path: ["tryouts"], status: 200 },
  ])("returns $status for Markdown segments $path", async ({ path, status }) => {
    const response = await getMarkdown(new Request(`${PUBLIC_ORIGIN}/md/${path.join("/")}`), {
      params: Promise.resolve({ path }),
    });

    expect(response.status).toBe(status);
  });
});

describe("retired Try CLI redirect matcher (property-based)", () => {
  const segment = fc.stringMatching(/^[a-z0-9._~-]{1,16}$/).filter((s) => s !== "." && s !== "..");
  const tail = fc.array(segment, { maxLength: 4 }).map((parts) => parts.map((p) => `/${p}`).join(""));

  it("redirects every /try and /try/* path to Tryouts", async () => {
    await fc.assert(
      fc.asyncProperty(tail, async (rest) => {
        const response = await unstable_getResponseFromNextConfig({
          url: `${PUBLIC_ORIGIN}/try${rest}`,
          nextConfig,
        });
        expect(response.status).toBe(308);
        expect(response.headers.get("location")).toBe(`${PUBLIC_ORIGIN}/tryouts`);
      }),
      { numRuns: 150 },
    );
  });

  it("never redirects public-host paths outside the /try family", async () => {
    const prefix = fc.constantFrom("/tryouts", "/trying", "/try-cli", "/try_", "/tryx", "/api/try", "/md/try", "/docs/try", "/blog/try", "");
    await fc.assert(
      fc.asyncProperty(prefix, tail, async (start, rest) => {
        const pathname = `${start}${rest}` || "/";
        fc.pre(!/^\/try(?:\/|$)/.test(pathname) && !/^\/(?:v2|landing-2)(?:\/|$)/.test(pathname));
        const response = await unstable_getResponseFromNextConfig({
          url: `${PUBLIC_ORIGIN}${pathname}`,
          nextConfig,
        });
        expect(response.headers.get("location")).toBeNull();
      }),
      { numRuns: 150 },
    );
  });
});
