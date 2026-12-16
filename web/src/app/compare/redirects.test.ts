import { describe, expect, it } from "vitest";
import config from "../../../next.config";
import { COMPETITORS } from "@/lib/comparison-data";

describe("comparison redirects", () => {
  it("redirects only known aliases to canonical pages with 301 status", async () => {
    const redirects = await config.redirects!();
    const aliases = redirects.filter((rule) => rule.source === "/alternatives" || rule.source.startsWith("/vs/"));
    expect(aliases).toHaveLength(COMPETITORS.length + 1);
    expect(aliases).toContainEqual({ source: "/alternatives", destination: "/compare", statusCode: 301 });
    for (const competitor of COMPETITORS) {
      expect(aliases).toContainEqual({
        source: `/vs/${competitor.slug.replace(/^agentclash-vs-/, "")}`,
        destination: `/compare/${competitor.slug}`,
        statusCode: 301,
      });
    }
  });
});
