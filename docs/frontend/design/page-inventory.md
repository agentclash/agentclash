# Page Inventory

Every page the frontend needs, mapped to the backend APIs that power it.

## Auth Pages

| Page | Route | Backend API | Status |
|---|---|---|---|
| Login | `/auth/login` | WorkOS AuthKit redirect | Built |
| Auth callback | `/auth/callback` | WorkOS code exchange | Built |
| CLI device verification | `/auth/device` | `POST /v1/cli-auth/device/approve`, `POST /v1/cli-auth/device/deny` | Built |
| Logout | sign-out button (`web/src/app/dashboard/sign-out-button.tsx`) | WorkOS session destroy | Built |

## Workspace pages

Workspace pages live under `web/src/app/(workspace)/workspaces/[workspaceId]/`, so the routes below are relative to `/workspaces/[workspaceId]`. The original standalone routes (`/runs/[id]`, `/replays/[id]`, `/compare?...`) were folded into the workspace tree. `/dashboard` is the signed-in landing page that routes into a workspace.

## Dashboard and Runs

| Page | Route | Backend API | Status |
|---|---|---|---|
| Workspace home | `/` | multiple workspace read APIs | Built |
| Run list | `/runs` | `GET /v1/workspaces/{workspaceID}/runs` | Built |
| Create run | dialog on `/runs` (`create-run-dialog.tsx`) | `POST /v1/runs` | Built |
| Run detail | `/runs/[runId]` | `GET /v1/runs/{id}`, `GET /v1/runs/{id}/agents` | Built |
| Run failures | `/runs/[runId]/failures` | run failure review APIs | Built |

## Replay

| Page | Route | Backend API | Status |
|---|---|---|---|
| Replay viewer | `/runs/[runId]/agents/[runAgentId]/replay` | `GET /v1/replays/{runAgentId}?limit=&cursor=` | Built |

Backend API returns: `state` (ready/pending/errored), `replay` object with summary, paginated `steps` array, `pagination` with cursor/limit/total.

The Go backend also serves a minimal HTML viewer at `GET /v1/replays/{runAgentId}/viewer`; the React page is the primary UI.

## Scorecards

| Page | Route | Backend API | Status |
|---|---|---|---|
| Scorecard view | `/runs/[runId]/agents/[runAgentId]/scorecard` | `GET /v1/scorecards/{runAgentId}` | Built |

Backend API returns: `state` (ready/pending/errored), `run_agent_status`, scorecard with `correctness_score`, `reliability_score`, `latency_score`, `cost_score`, `overall_score`, and full `scorecard` JSONB.

## Comparison

| Page | Route | Backend API | Status |
|---|---|---|---|
| Compare view | `/compare` (baseline/candidate chosen via query params) | `GET /v1/compare?baseline_run_id=&candidate_run_id=` | Built |
| Comparisons landing | `/comparisons` | run list + compare | Built |

Backend API returns: comparison status (comparable/not_comparable), dimension deltas, failure divergence, replay summary divergence, evidence quality warnings.

The Go backend also serves a minimal HTML viewer at `GET /v1/compare/viewer?baseline_run_id=&candidate_run_id=`.

## Settings / Management

| Page | Route | Backend API | Status |
|---|---|---|---|
| Agent deployments | `/deployments` | `GET /v1/workspaces/{workspaceID}/agent-deployments` | Built |
| Challenge packs | `/challenge-packs` (also `/library`, `/[packId]`, `/builder/[draftId]`) | `GET /v1/workspaces/{workspaceID}/challenge-packs` | Built |
| Reports | `/reports`, `/reports/[reportId]` | report snapshot APIs | Built |
| Workspace settings | `/settings`, `/settings/members` | workspace APIs | Built |

Other built workspace sections not detailed here: `artifacts`, `builds`, `ci-setup`, `datasets`, `eval-sessions`, `eval-sets`, `provider-accounts`, `regression-suites`, `release-gates`, `runtime-profiles`, `secrets`, `tools`.

---

## API Availability Summary

All of the following exist and are consumed by the frontend:

| API | Method | Exists |
|---|---|---|
| `POST /v1/runs` | Create a run | Yes |
| `GET /v1/workspaces/{workspaceID}/runs` | List runs | Yes |
| `GET /v1/runs/{id}` | Run detail | Yes |
| `GET /v1/runs/{id}/agents` | List run agents | Yes |
| `GET /v1/replays/{runAgentId}` | Replay with pagination | Yes |
| `GET /v1/scorecards/{runAgentId}` | Scorecard with states | Yes |
| `GET /v1/compare` | Cross-run comparison | Yes |
| `GET /v1/workspaces/{workspaceID}/agent-deployments` | List deployments | Yes |
| `GET /v1/workspaces/{workspaceID}/challenge-packs` | List packs | Yes |
| `GET /healthz` | Health check | Yes |
| `POST /v1/integrations/hosted-runs/{runID}/events` | Hosted callback | Yes |
