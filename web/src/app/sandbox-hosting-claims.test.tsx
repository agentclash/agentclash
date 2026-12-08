import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./landing";
import PricingPage from "./pricing/page";
import { getDocBySlug } from "@/lib/docs";

vi.mock("@/components/marketing/track-box", () => ({ TrackBox: () => null }));
vi.mock("@/components/marketing/luminous-grid", () => ({ LuminousGrid: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/marketing/expanded-cards-block", () => ({ ExpandedCardsBlock: () => null }));
vi.mock("@lobehub/icons", () => Object.fromEntries(["Anthropic", "Gemini", "Mistral", "OpenAI", "OpenRouter", "XAI"].map((name) => [name, Object.assign(() => null, { Color: () => null })])));
vi.mock("@workos-inc/authkit-nextjs/components", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

const STATEMENT = "Self-hosted: Docker or Kubernetes sandboxes, no E2B account needed. Hosted Free: bring your E2B token. Pro+: included.";

// Phrasings that tell a reader self-hosting needs E2B. Each was either on the
// site before or is a likely way to reintroduce the wrong claim.
const WRONG_CLAIMS = [
  /self-host\w*[^.]{0,80}?(?<!\bnot )(?<!n't )\b(?:requires?|needs?|must (?:have|bring))\s+(?:an?\s+|your own\s+)?E2B\b/i,
  /\bE2B\b[^.]{0,40}(?<!\bnot )\b(?:required|needed)\b[^.]{0,40}\bself-host/i,
  /self-host\w*[^.]{0,60}\bonly\b[^.]{0,40}\bE2B\b/i,
  /(?<!hosted\b[^.]{0,80})\(via E2B\)/i,
  /`e2b` vs `unconfigured`/,
  /\bunconfigured or e2b\b/i,
  /^- E2B or Kubernetes sandboxes for native execution$/m,
];

function listFiles(dir: string, match: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, match);
    return match.test(entry.name) ? [full] : [];
  });
}

function visibleText(html: string) {
  const document = new DOMParser().parseFromString(html, "text/html");
  document.querySelectorAll("script, style").forEach((node) => node.remove());
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

function faqJsonLd(html: string) {
  const document = new DOMParser().parseFromString(html, "text/html");
  return Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .map((node) => JSON.parse(node.textContent ?? "null"))
    .flatMap((data) => (Array.isArray(data) ? data : data?.["@graph"] ?? [data]))
    .filter((node) => node?.["@type"] === "FAQPage");
}

describe("self-hosting does not need E2B", () => {
  it("says so in the homepage sandbox section", () => {
    const html = renderToStaticMarkup(<HomePage />);
    const document = new DOMParser().parseFromString(html, "text/html");
    const note = document.querySelector('[data-testid="sandbox-hosting-note"]');
    expect(note?.textContent?.replace(/\s+/g, " ").trim()).toBe(STATEMENT);
    expect(note?.closest("section")?.textContent).toContain("E2B");
    const text = visibleText(html);
    expect(text).toContain("self-hosting needs no E2B account");
    expect(text).toContain("On hosted AgentClash, each agent boots into its own Firecracker microVM");
    expect(text).toContain("Self-hosted workers give each agent its own Docker container or Kubernetes Pod instead.");
    for (const pattern of WRONG_CLAIMS) expect(text, String(pattern)).not.toMatch(pattern);
  });

  it("says so on the pricing page and in its FAQ structured data", () => {
    const html = renderToStaticMarkup(<PricingPage />);
    const text = visibleText(html);
    expect(text).toContain("Self-hosting needs no E2B account: it runs Docker or Kubernetes sandboxes.");
    expect(text).toContain("On Free, runs that execute tools in a sandbox also need your own E2B token; paid tiers include hosted sandbox credit.");
    expect(text).toContain(STATEMENT);
    const selfHostAnswers = faqJsonLd(html)
      .flatMap((faq) => faq.mainEntity ?? [])
      .filter((entry: { name?: string }) => /self-host/i.test(entry.name ?? ""))
      .map((entry: { acceptedAnswer?: { text?: string } }) => entry.acceptedAnswer?.text ?? "");
    expect(selfHostAnswers.some((answer: string) => answer.includes(STATEMENT))).toBe(true);
    for (const pattern of WRONG_CLAIMS) expect(text, String(pattern)).not.toMatch(pattern);
  });

  it("says so at the top of the sandbox docs page", () => {
    const doc = getDocBySlug(["challenge-packs", "sandbox-and-e2b"]);
    expect(doc).not.toBeNull();
    const section = doc!.content.split("## Do I need an E2B account?")[1]?.split("\n## ")[0] ?? "";
    expect(section).toContain(STATEMENT);
    const rows = section.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| ---"));
    expect(rows).toEqual([
      "| Where you run AgentClash | Sandbox | E2B account |",
      "| Self-hosted | `SANDBOX_PROVIDER=docker` or `kubernetes` | Not needed |",
      "| Self-hosted, choosing E2B | `SANDBOX_PROVIDER=e2b` | Your own `E2B_API_KEY` and `E2B_TEMPLATE_ID` |",
      "| Hosted Free | E2B | Bring your own E2B token |",
      "| Hosted Pro and above | E2B | Included sandbox credit |",
    ]);
    expect(doc!.content.indexOf("## Do I need an E2B account?")).toBeLessThan(doc!.content.indexOf("## Pack-level"));
    expect(doc!.content).toContain("`e2b`, `docker`, `kubernetes`, or `unconfigured`");
  });

  it("leaves no wrong self-host E2B claim in the self-host and sandbox docs", () => {
    for (const slug of [["getting-started", "self-host"], ["challenge-packs", "sandbox-and-e2b"], ["architecture", "sandbox-layer"]]) {
      const doc = getDocBySlug(slug);
      expect(doc, slug.join("/")).not.toBeNull();
      for (const pattern of WRONG_CLAIMS) expect(doc!.content, `${slug.join("/")} ${pattern}`).not.toMatch(pattern);
    }
  });

  // backend/internal/worker/config_test.go
  // (TestLoadConfigFromEnvSelfHostProvidersNeedNoE2BCredentials) checks the
  // worker side of this claim: docker and kubernetes load without E2B keys.
  it("leaves no wrong self-host E2B claim anywhere in public copy", () => {
    const web = process.cwd();
    const files = [
      ...listFiles(path.join(web, "src"), /\.(ts|tsx)$/).filter((file) => !/\.test\.|\.property\./.test(file)),
      ...listFiles(path.join(web, "content"), /\.mdx?$/),
    ];
    expect(files.length).toBeGreaterThan(100);
    const hits = files.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      return WRONG_CLAIMS.filter((pattern) => pattern.test(source)).map((pattern) => `${path.relative(web, file)} ${pattern}`);
    });
    expect(hits).toEqual([]);
  });
});

describe("wrong-claim patterns", () => {
  it.each([
    "Self-hosting requires an E2B API key.",
    "To self-host you need E2B.",
    "E2B is required to self-host.",
    "| `SANDBOX_PROVIDER` | `e2b` vs `unconfigured` (noop) |",
    "Self-hosting is only available with E2B.",
    "Each agent boots into its own microVM (via E2B).",
  ])("catches %s", (claim) => {
    expect(WRONG_CLAIMS.some((pattern) => pattern.test(claim))).toBe(true);
  });

  it.each([
    STATEMENT,
    "Self-hosting needs no E2B account: it runs Docker or Kubernetes sandboxes.",
    "plus an E2B sandbox token on hosted Free; self-hosting needs no E2B account",
    "E2B is not required for self-hosting.",
    "a Firecracker microVM via E2B on hosted runs; Docker or Kubernetes when self-hosted",
    "On its hosted service AgentClash runs each agent in its own Firecracker microVM (via E2B), so every trial boots clean.",
  ])("allows %s", (claim) => {
    expect(WRONG_CLAIMS.some((pattern) => pattern.test(claim))).toBe(false);
  });

  const filler = fc.stringMatching(/^[a-z ,]{0,60}$/);
  const verb = fc.constantFrom("requires", "require", "needs", "need", "must have", "must bring");
  const article = fc.constantFrom("", "an ", "a ", "your own ");

  it("catches any self-host sentence that requires E2B", () => {
    fc.assert(
      fc.property(fc.constantFrom("Self-host", "self-hosting", "Self-hosted"), filler, verb, article, (subject, middle, need, art) => {
        const claim = `${subject}${middle} ${need} ${art}E2B token.`;
        expect(WRONG_CLAIMS.some((pattern) => pattern.test(claim))).toBe(true);
      }),
    );
  });

  it("allows any self-host sentence that says E2B is not needed", () => {
    fc.assert(
      fc.property(filler, fc.constantFrom("needs no E2B account", "does not need E2B", "doesn't need an E2B token", "runs without E2B"), (middle, negated) => {
        const claim = `Self-hosting${middle} ${negated}. Hosted Free: bring your E2B token.`;
        expect(WRONG_CLAIMS.some((pattern) => pattern.test(claim))).toBe(false);
      }),
    );
  });
});
