import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The homepage passes the latest CLI release from cli/CHANGELOG.md to the
// landing page and to its JSON-LD. These tests render the real RootPage so a
// dropped prop or a note moved behind an auth branch fails here.

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  release: undefined as { version: string; date: string } | null | undefined,
}));

vi.mock("@workos-inc/authkit-nextjs", () => ({ withAuth: async () => ({}) }));
vi.mock("@workos-inc/authkit-nextjs/components", () => ({
  useAuth: () => ({ user: state.user, loading: false }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/auth/returning", () => ({ isReturningVisitor: async () => false }));
vi.mock("@/lib/cli-release-source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cli-release-source")>();
  return {
    ...actual,
    getLatestCliRelease: () =>
      state.release === undefined ? actual.getLatestCliRelease() : state.release,
  };
});
vi.mock("@/components/marketing/track-box", () => ({ TrackBox: () => null }));
vi.mock("@/components/marketing/luminous-grid", () => ({
  LuminousGrid: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/marketing/expanded-cards-block", () => ({ ExpandedCardsBlock: () => null }));
vi.mock("@lobehub/icons", () =>
  Object.fromEntries(
    ["Anthropic", "Gemini", "Mistral", "OpenAI", "OpenRouter", "XAI"].map((name) => [
      name,
      Object.assign(() => null, { Color: () => null }),
    ]),
  ),
);

const { default: RootPage } = await import("./page");
const { default: HomePage } = await import("./landing");

const manifest = JSON.parse(
  readFileSync(path.join(process.cwd(), "..", ".github", ".release-please-manifest.json"), "utf8"),
) as { cli: string };

async function renderRootPage(): Promise<Document> {
  const html = renderToStaticMarkup(await RootPage());
  return new DOMParser().parseFromString(html, "text/html");
}

function softwareApplication(document: Document): Record<string, unknown> | undefined {
  const script = document.getElementById("agentclash-homepage-schema");
  const data = JSON.parse(script?.textContent ?? "[]") as Array<Record<string, unknown>>;
  return data.find((item) => item["@type"] === "SoftwareApplication");
}

beforeEach(() => {
  state.user = null;
  state.release = undefined;
});

describe("homepage CLI release", () => {
  it("shows the changelog release in the note and the JSON-LD softwareVersion", async () => {
    const document = await renderRootPage();
    const note = document.querySelector('[data-testid="cli-release-note"]');
    expect(note).not.toBeNull();
    expect(note?.textContent).toContain(`Latest CLI release: v${manifest.cli}, dated `);
    expect(softwareApplication(document)?.softwareVersion).toBe(manifest.cli);
  });

  it("keeps the note when the client sees a signed-in user", async () => {
    state.user = { id: "user" };
    const document = await renderRootPage();
    expect(document.querySelector('[data-testid="cli-release-note"]')?.textContent).toContain(
      `v${manifest.cli}`,
    );
  });

  it("renders the note from the prop for signed-out and signed-in visitors", () => {
    const release = { version: "9.8.7", date: "2027-03-04" };
    for (const user of [null, { id: "user" }]) {
      state.user = user;
      const html = renderToStaticMarkup(<HomePage cliRelease={release} />);
      expect(html).toContain('data-testid="cli-release-note"');
      expect(html).toContain(">v9.8.7</a>");
    }
  });

  it("leaves out the note and softwareVersion when the changelog cannot be read", async () => {
    state.release = null;
    const document = await renderRootPage();
    expect(document.querySelector('[data-testid="cli-release-note"]')).toBeNull();
    const app = softwareApplication(document);
    expect(app).toBeDefined();
    expect(app).not.toHaveProperty("softwareVersion");
  });
});
