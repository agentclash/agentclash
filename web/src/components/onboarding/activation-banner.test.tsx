import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ActivationBanner } from "./activation-banner";

vi.mock("@/lib/workspace-readiness", () => ({
  useWorkspaceReadiness: () => ({
    ready: false, isLoading: false,
    nextStep: { key: "deployment", label: "Deploy an agent", cta: "Create deployment", href: "/workspaces/ws/deployments", done: false },
    steps: [{ done: true }, { done: false }],
  }),
}));
const { getAccessToken, trackClick } = vi.hoisted(() => ({
  getAccessToken: async () => "token",
  trackClick: vi.fn(),
}));
vi.mock("@workos-inc/authkit-nextjs/components", () => ({
  useAccessToken: () => ({ getAccessToken }),
}));
vi.mock("@/lib/api/client", () => ({
  createApiClient: () => ({ get: async () => ({ items: [] }) }),
}));
vi.mock("@/lib/api/swr", () => ({ useApiMutator: () => ({ mutateMany: vi.fn() }) }));
vi.mock("@/components/analytics/setup-step-tracker", () => ({
  SetupStepView: () => null, trackSetupStepClick: trackClick,
}));

it.each([
  ["Add provider", "provider-accounts"],
  ["Create runtime profile", "runtime-profiles"],
])("closes the dialog opened from the deployment banner when clicking %s", async (label, destination) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.history.replaceState({}, "", "/workspaces/ws/deployments");
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<ActivationBanner workspaceId="ws" />));
    const action = Array.from(container.querySelectorAll("button, a")).find((el) => el.textContent?.includes("Create deployment")) as HTMLElement;
    await act(async () => action.click());
    expect(document.body.textContent).toContain("Name it, tell it what to do, and pick a model");
    expect(trackClick).toHaveBeenCalledWith({ step: "deployment", action: "continue", surface: "activation_banner", workspaceId: "ws" });
    const link = document.querySelector<HTMLAnchorElement>(
      `[role="dialog"] a[href="/workspaces/ws/${destination}"]`,
    );
    expect(link?.textContent).toBe(label);
    link!.addEventListener("click", (event) => event.preventDefault(), { once: true });
    await act(async () => link!.click());
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
