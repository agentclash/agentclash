import React from "react";
import { readFileSync } from "node:fs";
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
  /\bE2B\b[^.]{0,40}\b(?:required|needed)\b[^.]{0,40}\bself-host/i,
  /`e2b` vs `unconfigured`/,
  /^- E2B or Kubernetes sandboxes for native execution$/m,
];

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
    for (const pattern of WRONG_CLAIMS) expect(text, String(pattern)).not.toMatch(pattern);
  });

  it("says so on the pricing page and in its FAQ structured data", () => {
    const html = renderToStaticMarkup(<PricingPage />);
    const text = visibleText(html);
    expect(text).toContain("Self-hosting needs no E2B account: it runs Docker or Kubernetes sandboxes.");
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
    expect(section).toMatch(/\| Self-hosted \|[^\n]*docker[^\n]*kubernetes[^\n]*\| Not needed \|/);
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

  it("matches the sandbox providers the worker accepts", () => {
    const config = readFileSync(path.join(process.cwd(), "..", "backend", "internal", "worker", "config.go"), "utf8");
    const accepted = config.match(/case "unconfigured", "e2b", "docker", "kubernetes":/);
    expect(accepted, "worker SANDBOX_PROVIDER values changed; update the self-host E2B wording").not.toBeNull();
  });
});

describe("wrong-claim patterns", () => {
  it.each([
    "Self-hosting requires an E2B API key.",
    "To self-host you need E2B.",
    "E2B is required to self-host.",
    "| `SANDBOX_PROVIDER` | `e2b` vs `unconfigured` (noop) |",
  ])("catches %s", (claim) => {
    expect(WRONG_CLAIMS.some((pattern) => pattern.test(claim))).toBe(true);
  });

  it.each([
    STATEMENT,
    "Self-hosting needs no E2B account: it runs Docker or Kubernetes sandboxes.",
    "plus an E2B sandbox token on hosted Free; self-hosting needs no E2B account",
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
