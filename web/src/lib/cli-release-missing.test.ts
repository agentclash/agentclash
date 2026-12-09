import { describe, expect, it, vi } from "vitest";

// When cli/CHANGELOG.md cannot be read, public surfaces omit the release line
// instead of showing a placeholder or a stale value.
vi.mock("@/lib/cli-release-source", () => ({
  getLatestCliRelease: () => null,
}));

const { buildPublicLlmsIndex, resolvePublicContent } = await import("@/lib/public-content");

describe("public content without a readable CLI changelog", () => {
  it("leaves the release line out of llms.txt", () => {
    const llms = buildPublicLlmsIndex("https://www.agentclash.dev");
    expect(llms).not.toContain("Latest CLI release");
    expect(llms).toContain(
      "turns failures into regression gates.\n\nUse the exact Markdown URLs",
    );
  });

  it("leaves the release section out of the homepage Markdown", () => {
    const home = resolvePublicContent("/")?.renderMarkdown("https://www.agentclash.dev") ?? "";
    expect(home).not.toContain("Latest CLI release");
    expect(home.trimEnd().endsWith("- [Compare tools](https://www.agentclash.dev/compare)")).toBe(true);
  });
});
