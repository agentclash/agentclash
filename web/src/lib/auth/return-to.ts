import { TRY_CLI_DEMO_SLUGS } from "@/lib/try-cli/demo-slugs";

const DEFAULT_RETURN_TO = "/dashboard";
const DEVICE_PATH = "/auth/device";
const GITHUB_SETUP_PATH = "/github/setup";
const INVITE_ORG_PATH_PREFIX = "/invites/organization/";
const INVITE_WORKSPACE_PATH_PREFIX = "/invites/workspace/";
const INVITE_TOKEN_PATTERN = /^invite_[A-Za-z0-9_-]{32,256}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_RETURN_PATHS = new Set([
  DEFAULT_RETURN_TO,
  DEVICE_PATH,
  GITHUB_SETUP_PATH,
  "/vibe-evals",
]);
const PLAN_INTENT_PATTERN = /^(pro|team)$/;
const RETURN_TO_BASE_URL = "http://agentclash.local";

export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return DEFAULT_RETURN_TO;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw, RETURN_TO_BASE_URL);
  } catch {
    return DEFAULT_RETURN_TO;
  }

  if (parsed.origin !== RETURN_TO_BASE_URL) {
    return DEFAULT_RETURN_TO;
  }

  if (parsed.pathname.startsWith(INVITE_ORG_PATH_PREFIX)) {
    return buildInviteReturnTo("organization", parsed.pathname);
  }

  if (parsed.pathname.startsWith(INVITE_WORKSPACE_PATH_PREFIX)) {
    return buildInviteReturnTo("workspace", parsed.pathname);
  }

  if (parsed.pathname === "/tryouts") return buildTryoutReturnTo(parsed.searchParams);
  if (parsed.pathname.startsWith("/try/")) return buildDemoReturnTo(parsed.pathname.slice(5));

  if (!ALLOWED_RETURN_PATHS.has(parsed.pathname)) {
    return DEFAULT_RETURN_TO;
  }

  if (parsed.pathname === "/vibe-evals") return buildVibeReturnTo(parsed.searchParams);

  if (parsed.pathname === DEVICE_PATH) {
    return buildDeviceReturnTo(parsed.searchParams.get("user_code"));
  }

  if (parsed.pathname === GITHUB_SETUP_PATH) {
    return buildGitHubSetupReturnTo(parsed.searchParams);
  }

  if (parsed.pathname === DEFAULT_RETURN_TO) {
    return buildDashboardReturnTo(parsed.searchParams);
  }

  return DEFAULT_RETURN_TO;
}

export function buildDashboardReturnTo(searchParams: URLSearchParams): string {
  const plan = searchParams.get("plan");
  if (!plan || !PLAN_INTENT_PATTERN.test(plan)) {
    return DEFAULT_RETURN_TO;
  }
  return `${DEFAULT_RETURN_TO}?${new URLSearchParams({ plan }).toString()}`;
}

export function buildInviteReturnTo(
  inviteType: "organization" | "workspace",
  pathname: string,
): string {
  const prefix =
    inviteType === "organization"
      ? INVITE_ORG_PATH_PREFIX
      : INVITE_WORKSPACE_PATH_PREFIX;
  if (!pathname.startsWith(prefix)) {
    return DEFAULT_RETURN_TO;
  }
  const inviteToken = pathname.slice(prefix.length);
  if (!INVITE_TOKEN_PATTERN.test(inviteToken) && !UUID_PATTERN.test(inviteToken)) {
    return DEFAULT_RETURN_TO;
  }
  return `${prefix}${inviteToken}`;
}

export function buildGitHubSetupReturnTo(searchParams: URLSearchParams): string {
  const installationID = searchParams.get("installation_id");
  const state = searchParams.get("state");
  if (
    !installationID?.match(/^\d+$/) ||
    !state?.match(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  ) {
    return GITHUB_SETUP_PATH;
  }

  const params = new URLSearchParams({
    installation_id: installationID,
    state: state.slice(0, 4096),
  });
  const setupAction = searchParams.get("setup_action");
  if (setupAction?.match(/^[A-Za-z0-9_-]{1,64}$/)) {
    params.set("setup_action", setupAction);
  }
  const code = searchParams.get("code");
  if (code?.match(/^[A-Za-z0-9_-]{1,256}$/)) {
    params.set("code", code);
  }
  return `${GITHUB_SETUP_PATH}?${params.toString()}`;
}

export function buildDeviceReturnTo(
  rawUserCode: string | null | undefined,
): string {
  const userCode = normalizeDeviceUserCode(rawUserCode);
  if (!userCode) {
    return DEVICE_PATH;
  }

  const params = new URLSearchParams({ user_code: userCode });
  return `${DEVICE_PATH}?${params.toString()}`;
}

export function normalizeDeviceUserCode(
  rawUserCode: string | FormDataEntryValue | null | undefined,
): string {
  if (typeof rawUserCode !== "string") {
    return "";
  }

  const normalized = rawUserCode
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);

  if (!normalized) {
    return "";
  }

  if (normalized.length <= 4) {
    return normalized;
  }

  return `${normalized.slice(0, 4)}-${normalized.slice(4)}`;
}

// Preserve only Vibe's private object identities and view intent, never arbitrary
// URLs, messages or model-generated redirect parameters.
export function buildVibeReturnTo(input: URLSearchParams): string {
  const params = new URLSearchParams();
  for (const key of ["session", "agent", "workspace", "run", "thread", "keep_run"]) {
    const value = input.get(key);
    if (value && UUID_PATTERN.test(value)) params.set(key, value);
  }
  if (input.get("keep") === "1" && params.has("session") && params.has("agent")) params.set("keep", "1");
  const view = input.get("view");
  // The current panes (agent, tests, results) and the legacy names that
  // use-vibe-navigation still reads.
  if (view && ["agent", "tests", "results", "build", "try", "checks"].includes(view)) params.set("view", view);
  // Keep the start door (build or improve) so sign-in returns to the same start screen,
  // unless a session is open, which takes precedence. source=local-report survives only
  // together with start=improve; no other start or source value survives sign-in.
  const start = input.get("start");
  if ((start === "build" || start === "improve") && !params.has("session")) {
    params.set("start", start);
    if (start === "improve" && input.get("source") === "local-report") params.set("source", "local-report");
  }
  return `/vibe-evals${params.size ? `?${params}` : ""}`;
}

// A result ID is navigation intent only. The result API remains responsible for access.
export function buildTryoutReturnTo(input: URLSearchParams): string {
  const id = input.get("tryout");
  return id && UUID_PATTERN.test(id) ? `/tryouts?${new URLSearchParams({ tryout: id })}` : "/tryouts";
}

export function buildDemoReturnTo(slug: string): string {
  return TRY_CLI_DEMO_SLUGS.some(known => known === slug) ? `/try/${slug}` : DEFAULT_RETURN_TO;
}

export function isTryoutReturnTo(destination: string): boolean {
  return destination === "/tryouts" || destination.startsWith("/tryouts?") || destination.startsWith("/try/");
}

// Public result routes do not guard workspace setup. Check membership before returning.
export function authCompletionReturnTo(raw: string): string {
  const destination = sanitizeReturnTo(raw);
  return isTryoutReturnTo(destination)
    ? `/dashboard?${new URLSearchParams({ returnTo: destination })}`
    : destination;
}
