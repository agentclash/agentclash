import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { GET as getLlmsIndex } from "@/app/llms.txt/route";
import { GET as getMarkdown } from "@/app/md/[[...path]]/route";
import { FACTUAL_PAGES, pricingSummary } from "@/lib/factual-pages";
import { PRICING_TIERS, type Tier } from "@/lib/pricing-data";
import { isMarkdownNegotiablePath } from "@/lib/public-http";
import { PUBLIC_PAGE_ROUTE_COVERAGE } from "@/lib/public-route-coverage";
import { resolvePublicContent } from "@/lib/public-content";

function tier(name: string, value: string, suffix: string): Tier {
  return {
    name,
    prices: { monthly: { value, suffix }, yearly: { value: "ignored", suffix: "ignored" } },
    blurb: "",
    cta: { label: "", href: "" },
    features: [],
    shader: { colorA: "", colorB: "" },
  };
}

describe("pricingSummary", () => {
  it("joins name, monthly value and suffix per tier in order", () => {
    expect(pricingSummary([tier("Free", "$0", "/ month"), tier("Pro", "$49", "/ month")])).toBe(
      "Free $0 / month, Pro $49 / month",
    );
  });

  it("drops empty or whitespace-only parts instead of leaving double spaces", () => {
    expect(pricingSummary([tier("Enterprise", "Custom", "")])).toBe("Enterprise Custom");
    expect(pricingSummary([tier("Enterprise", "Custom", "   ")])).toBe("Enterprise Custom");
  });

  it("uses monthly, not yearly, prices", () => {
    expect(pricingSummary([tier("Pro", "$49", "/ month")])).not.toContain("ignored");
  });

  it("returns an empty string for no tiers", () => {
    expect(pricingSummary([])).toBe("");
  });

  it("matches every live pricing tier so /press cannot drift from /pricing", () => {
    const summary = pricingSummary(PRICING_TIERS);
    for (const t of PRICING_TIERS) {
      expect(summary).toContain(`${t.name} ${t.prices.monthly.value}`);
    }
    expect(summary.split(", ")).toHaveLength(PRICING_TIERS.length);
  });
});

describe("press page", () => {
  const press = FACTUAL_PAGES.press;
  const body = (heading: string) => press.sections.find((s) => s.heading === heading)?.body ?? "";

  it("is registered at /press with route coverage", () => {
    expect(press.path).toBe("/press");
    expect(PUBLIC_PAGE_ROUTE_COVERAGE).toContainEqual({ route: "/press", adapter: "registry" });
  });

  it("embeds the live pricing summary in the key facts", () => {
    expect(body("Key facts")).toContain(pricingSummary(PRICING_TIERS));
  });

  it("states that E2B is optional for self-hosting", () => {
    expect(body("Key facts")).toMatch(/self-hosted deployments can use E2B, Docker \([^)]*\), or Kubernetes/);
    expect(body("Key facts")).toContain("E2B is optional when you self-host");
  });

  it("appears in the real sitemap, llms.txt, Markdown export and negotiation allowlist", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    expect(sitemap().map((entry) => entry.url)).toContain("https://www.agentclash.dev/press");

    const llms = await getLlmsIndex(new Request("https://www.agentclash.dev/llms.txt")).text();
    expect(llms).toContain("https://www.agentclash.dev/md/press");

    expect(isMarkdownNegotiablePath("/press")).toBe(true);

    const md = await getMarkdown(new Request("https://www.agentclash.dev/md/press"), {
      params: Promise.resolve({ path: ["press"] }),
    });
    expect(md.status).toBe(200);
    expect(md.headers.get("content-type")).toContain("text/markdown");
    expect(await md.text()).toContain("When another tool is the better pick");
  });

  it("is published to the sitemap and llms surfaces with a Markdown export", () => {
    const content = resolvePublicContent("/press");
    expect(content).toBeDefined();
    expect(content?.includeIn.sitemap).toBe(true);
    expect(content?.includeIn.llms).toBe(true);
    const markdown = content?.renderMarkdown() ?? "";
    expect(markdown).toContain("When another tool is the better pick");
    expect(markdown).toContain("hello@agentclash.dev");
  });
});
