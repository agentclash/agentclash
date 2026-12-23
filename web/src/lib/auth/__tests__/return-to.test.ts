import { describe, expect, it } from "vitest";
import {
  buildInviteReturnTo,
  buildGitHubSetupReturnTo,
  buildDashboardReturnTo,
  buildDeviceReturnTo,
  normalizeDeviceUserCode,
  sanitizeReturnTo,
} from "../return-to";

describe("sanitizeReturnTo", () => {
  it("defaults to dashboard for unsafe values", () => {
    expect(sanitizeReturnTo(undefined)).toBe("/dashboard");
    expect(sanitizeReturnTo("https://evil.example")).toBe("/dashboard");
    expect(sanitizeReturnTo("//evil.example")).toBe("/dashboard");
    expect(sanitizeReturnTo("/workspaces/ws-1")).toBe("/dashboard");
  });

  it("preserves the device verification route with a normalized code", () => {
    expect(sanitizeReturnTo("/auth/device?user_code=ab cd-1234&foo=bar")).toBe(
      "/auth/device?user_code=ABCD-1234",
    );
  });

  it("preserves a sanitized GitHub setup callback", () => {
    expect(
      sanitizeReturnTo(
        "/github/setup?installation_id=42&state=abc_DEF-123.sig_456&setup_action=install&code=oauth_Code-123&evil=https://example.com",
      ),
    ).toBe(
      "/github/setup?installation_id=42&state=abc_DEF-123.sig_456&setup_action=install&code=oauth_Code-123",
    );
  });

  it("preserves paid plan intent on the dashboard return path", () => {
    expect(sanitizeReturnTo("/dashboard?plan=pro&evil=https://example.com")).toBe(
      "/dashboard?plan=pro",
    );
    expect(sanitizeReturnTo("/dashboard?plan=enterprise")).toBe("/dashboard");
  });

  it("preserves invite accept routes", () => {
    const membershipId = "018f9f2e-65cb-7d0b-9c98-0df2ce4076d8";
    const inviteToken = "invite_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi0123456789";

    expect(sanitizeReturnTo(`/invites/organization/${membershipId}`)).toBe(
      `/invites/organization/${membershipId}`,
    );
    expect(sanitizeReturnTo(`/invites/workspace/${inviteToken}`)).toBe(
      `/invites/workspace/${inviteToken}`,
    );
  });

  it("rejects malformed invite accept routes", () => {
    expect(sanitizeReturnTo("/invites/organization/not-a-uuid")).toBe(
      "/dashboard",
    );
    expect(
      sanitizeReturnTo(
        "/invites/workspace/018f9f2e-65cb-7d0b-9c98-0df2ce4076d8/extra",
      ),
    ).toBe("/dashboard");
  });
});

describe("github setup return-to helpers", () => {
  const callback = "/github/setup?installation_id=42&state=abc.def";

  it.each(["a", "a".repeat(256)])("keeps a valid authorization code (%s)", (code) => {
    expect(sanitizeReturnTo(`${callback}&code=${code}`)).toBe(`${callback}&code=${code}`);
  });

  it.each(["", "a".repeat(257), "abc%0A", "bad%20code", "bad%2Fcode"])(
    "drops an invalid authorization code (%s)",
    (code) => {
      expect(sanitizeReturnTo(`${callback}&code=${code}`)).toBe(callback);
    },
  );

  it("requires installation id and signed state", () => {
    expect(buildGitHubSetupReturnTo(new URLSearchParams("installation_id=x"))).toBe(
      "/github/setup",
    );
  });
});

describe("dashboard return-to helpers", () => {
  it("keeps only supported paid plan intent", () => {
    expect(buildDashboardReturnTo(new URLSearchParams("plan=team"))).toBe(
      "/dashboard?plan=team",
    );
    expect(buildDashboardReturnTo(new URLSearchParams("plan=free"))).toBe(
      "/dashboard",
    );
  });
});

describe("device return-to helpers", () => {
  it("normalizes the verification code format", () => {
    expect(normalizeDeviceUserCode("ab cd-1234")).toBe("ABCD-1234");
    expect(normalizeDeviceUserCode("abc")).toBe("ABC");
    expect(normalizeDeviceUserCode(null)).toBe("");
  });

  it("builds a safe device return path", () => {
    expect(buildDeviceReturnTo("ab cd-1234")).toBe(
      "/auth/device?user_code=ABCD-1234",
    );
    expect(buildDeviceReturnTo("")).toBe("/auth/device");
  });
});

describe("invite return-to helpers", () => {
  it("builds safe invite return paths", () => {
    const membershipId = "018f9f2e-65cb-7d0b-9c98-0df2ce4076d8";

    expect(
      buildInviteReturnTo("organization", `/invites/organization/${membershipId}`),
    ).toBe(`/invites/organization/${membershipId}`);
    expect(
      buildInviteReturnTo(
        "workspace",
        "/invites/workspace/invite_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi0123456789",
      ),
    ).toBe(
      "/invites/workspace/invite_ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi0123456789",
    );
  });
});

it("preserves only validated Vibe save identities through sign-in", () => {
  const id = "a8000000-0000-4000-8000-000000000001";
  const next = sanitizeReturnTo(`/vibe-evals?session=${id}&agent=${id}&keep_run=${id}&keep=1&view=checks&workspace=${id}&next=https://evil.example&content=secret`);
  const params = new URL(next, "http://localhost").searchParams;
  expect(params.get("session")).toBe(id);
  expect(params.get("agent")).toBe(id);
  expect(params.get("keep_run")).toBe(id);
  expect(params.get("keep")).toBe("1");
  expect(params.has("next")).toBe(false);
  expect(params.has("content")).toBe(false);
  expect(sanitizeReturnTo("/vibe-evals?session=invalid&agent=https://evil.example&keep=1")).toBe("/vibe-evals");
  expect(sanitizeReturnTo("//evil.example/vibe-evals")).toBe("/dashboard");
  // The local report link keeps only its one fixed pair of values through sign-in.
  expect(sanitizeReturnTo("/vibe-evals?start=improve&source=local-report&utm_source=codex&next=https://evil.example")).toBe("/vibe-evals?start=improve&source=local-report");
  for (const other of ["source=local-report", "start=javascript:alert(1)&source=local-report", "start=https://evil.example", "start=BUILD", "start="]) expect(sanitizeReturnTo(`/vibe-evals?${other}`)).toBe("/vibe-evals");
  expect(sanitizeReturnTo(`/vibe-evals?session=${id}&start=improve&source=local-report`)).toBe(`/vibe-evals?session=${id}`);
});

it("keeps the Vibe start door through sign-in", () => {
  const id = "a8000000-0000-4000-8000-000000000001";
  // "Your free build is used. Sign in to continue." returns to the build start screen.
  expect(sanitizeReturnTo("/vibe-evals?start=build")).toBe("/vibe-evals?start=build");
  // The improve start screen's "Sign in to connect a live app" / "Sign in to import an SDK report".
  expect(sanitizeReturnTo("/vibe-evals?start=improve")).toBe("/vibe-evals?start=improve");
  expect(sanitizeReturnTo("/vibe-evals?start=improve&source=https://evil.example&next=https://evil.example")).toBe("/vibe-evals?start=improve");
  // source=local-report belongs only to the local report link.
  expect(sanitizeReturnTo("/vibe-evals?start=build&source=local-report&utm_source=codex")).toBe("/vibe-evals?start=build");
  // Other validated Vibe parameters survive alongside the start door.
  expect(sanitizeReturnTo(`/vibe-evals?start=build&view=agent&workspace=${id}`)).toBe(`/vibe-evals?workspace=${id}&view=agent&start=build`);
  // An open session takes precedence over the start door.
  expect(sanitizeReturnTo(`/vibe-evals?session=${id}&start=build`)).toBe(`/vibe-evals?session=${id}`);
  expect(sanitizeReturnTo(`/vibe-evals?session=${id}&start=improve`)).toBe(`/vibe-evals?session=${id}`);
  // Only the exact /vibe-evals path keeps start.
  expect(sanitizeReturnTo("/dashboard?start=build")).toBe("/dashboard");
});

it("keeps the current Vibe pane through sign-in", () => {
  const id = "a8000000-0000-4000-8000-000000000001";
  for (const view of ["agent", "tests", "results", "checks"]) {
    const next = sanitizeReturnTo(`/vibe-evals?session=${id}&view=${view}`);
    expect(new URL(next, "http://localhost").searchParams.get("view")).toBe(view);
  }
  expect(sanitizeReturnTo(`/vibe-evals?session=${id}&view=javascript:alert(1)`)).toBe(`/vibe-evals?session=${id}`);
});

describe("tryout signup returns", () => {
  const id = "018f9f2e-65cb-7d0b-9c98-0df2ce4076d8";
  it("keeps only a valid result identity", () => {
    expect(sanitizeReturnTo(`/tryouts?tryout=${id}&workspace=${id}&claim=1#saved`)).toBe(`/tryouts?tryout=${id}`);
    expect(sanitizeReturnTo("/tryouts?tryout=invalid&next=https://evil.example")).toBe("/tryouts");
    expect(sanitizeReturnTo("/tryouts")).toBe("/tryouts");
  });
  it("accepts catalog demos and strips every argument", () => {
    expect(sanitizeReturnTo("/try/codex?session=secret#terminal")).toBe("/try/codex");
    for (const path of ["/try/unknown", "/try/codex/extra", "/try/%63odex", "/tryouts/extra", "/\\evil.example/tryouts", "//evil.example/tryouts"]) expect(sanitizeReturnTo(path)).toBe("/dashboard");
  });
});

describe("auth completion routing", () => {
  it("routes public tryout destinations through workspace setup guard", async () => {
    const { authCompletionReturnTo } = await import("../return-to");
    for (const destination of ["/tryouts", "/tryouts?tryout=018f9f2e-65cb-7d0b-9c98-0df2ce4076d8", "/try/codex"]) {
      expect(authCompletionReturnTo(destination)).toBe(`/dashboard?${new URLSearchParams({ returnTo: destination })}`);
    }
    for (const destination of ["/dashboard?plan=pro", "/auth/device?user_code=ABCD-1234", "/vibe-evals?view=results"]) expect(authCompletionReturnTo(destination)).toBe(destination);
    expect(authCompletionReturnTo("/try/unknown")).toBe("/dashboard");
  });
});
