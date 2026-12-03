# Worker Local Development

Purpose: give the repo one short path for starting the Temporal worker locally.

## What the worker does

The worker (`backend/cmd/worker`) covers:

- config bootstrapping from environment
- Postgres connection setup for workflow activities
- Temporal client connection and worker startup
- registration of `RunWorkflow`, `RunAgentWorkflow` and the other workflows and activities from `backend/internal/workflow`
- `hosted_external` black-box execution via the standardized `POST /agentclash/runs` contract
- native execution through the sandbox abstraction (`unconfigured`, `e2b`, `docker` or `kubernetes`)
- replay generation (`BuildRunAgentReplay` activity) and scorecard generation (`BuildRunScorecard` activity, `backend/internal/repository/run_scorecard.go`)
- polling of the task queues listed under `WORKER_TASK_QUEUES` below
- graceful shutdown for local development

Not provided:

- durable sandbox-handle persistence
- challenge workspace bundle storage beyond the JSON execution inputs already stored in the frozen execution context

## Local startup

From the repository root:

```bash
cp backend/.env.example backend/.env
cd backend
set -a
source .env
set +a
go run ./cmd/worker
```

Or from the repository root with the make target:

```bash
make worker
```

The worker expects:

- Postgres reachable through `DATABASE_URL`
- Temporal reachable through `TEMPORAL_HOST_PORT` and `TEMPORAL_NAMESPACE`
- for native runs with a real sandbox: `SANDBOX_PROVIDER=e2b` with `E2B_API_KEY` and `E2B_TEMPLATE_ID`, or `SANDBOX_PROVIDER=docker` with a reachable local Docker daemon, or `SANDBOX_PROVIDER=kubernetes`

For local development, the intended setup is:

1. `make db-up`
2. `make db-migrate`
3. start a Temporal local dev server or point the env vars at a dev namespace
4. if you want native runs, publish the repo template from `backend/e2b-template/` and set `E2B_TEMPLATE_ID`
5. run `make worker`
6. separately run `make api-server`

Native sandbox staging is intentionally narrow. The worker uploads only the execution inputs that already exist in the frozen context today:

- `/workspace/agentclash/run-context.json`
- `/workspace/agentclash/challenge-pack-manifest.json`
- `/workspace/agentclash/challenges.json`
- `/workspace/agentclash/challenge-input-set.json` when present

There is no full challenge workspace bundle system.

## Worker env vars

- `DATABASE_URL`: Postgres connection string. Default `postgres://agentclash:agentclash@localhost:5432/agentclash?sslmode=disable`
- `TEMPORAL_HOST_PORT`: Temporal target. Default `localhost:7233`
- `TEMPORAL_NAMESPACE`: Temporal namespace. Default `default`
- `WORKER_IDENTITY`: Temporal worker identity string. Default `agentclash-worker@<hostname>`
- `HOSTED_RUN_CALLBACK_BASE_URL`: public API base URL used in hosted callback URLs. Default `http://localhost:8080`
- `HOSTED_RUN_CALLBACK_SECRET`: shared secret used to sign hosted callback bearer tokens. Default `agentclash-dev-hosted-callback-secret`
- `WORKER_STOP_TIMEOUT`: Temporal SDK stop grace. Default `30s`
- `WORKER_SHUTDOWN_TIMEOUT`: worker/reaper and activity-cleanup deadline. Default `90s`; must exceed twice `WORKER_STOP_TIMEOUT`
- `WORKER_CLEANUP_TIMEOUT`: additional idle sandbox pool cleanup deadline. Default `30s`
- `WORKER_TASK_QUEUES`: comma-separated Temporal task queues to poll. Valid classes are `execution`, `scoring` and `background`; the legacy name `RunWorkflow` expands to all three. Falls back to the single-queue `WORKER_TASK_QUEUE`, then to all three classes. Run separate workers per class to scale them independently (see [worker scaling](../deployment/worker-scaling.md))
- `SANDBOX_PROVIDER`: sandbox provider selector. Supported values: `unconfigured`, `e2b`, `docker`, `kubernetes`. Default `unconfigured`
- `E2B_API_KEY`: E2B API key. Required when `SANDBOX_PROVIDER=e2b`
- `E2B_TEMPLATE_ID`: E2B template ID or alias for the AgentClash worker sandbox. Required when `SANDBOX_PROVIDER=e2b`
- `E2B_API_BASE_URL`: optional E2B API base URL override
- `E2B_REQUEST_TIMEOUT`: HTTP timeout for E2B API calls. Default `30s`
- `SANDBOX_DOCKER_HOST`, `SANDBOX_DOCKER_IMAGE` (default `python:3.12-slim`), `SANDBOX_DOCKER_PULL_MISSING` (default `true`), `SANDBOX_DOCKER_STOP_TIMEOUT`, `SANDBOX_DOCKER_MAX_EXEC_OUTPUT_BYTES`, `SANDBOX_DOCKER_MEMORY_BYTES`, `SANDBOX_DOCKER_NANO_CPUS`: Docker provider settings
- `SANDBOX_K8S_KUBECONFIG`, `SANDBOX_K8S_NAMESPACE` (default `agentclash-sandboxes`), `SANDBOX_K8S_DEFAULT_IMAGE`, `SANDBOX_K8S_IMAGE_MAP`, `SANDBOX_K8S_CPU_*`/`SANDBOX_K8S_MEMORY_*`, `SANDBOX_K8S_RUN_AS_NON_ROOT`, `SANDBOX_K8S_SERVICE_ACCOUNT`: Kubernetes provider settings (see [k8s sandbox](../deployment/k8s-sandbox.md))

## Template Setup

Before replacing workers, follow the [maintenance runbook](../deployment/maintenance.md).
Shutdown grace does not make in-memory human-turn activities resumable.

The repo-owned E2B template lives in `backend/e2b-template/`.

It preserves the `/workspace` contract used by the engine and tests. Build and publish it with the E2B CLI, then set the resulting template ID or alias in `E2B_TEMPLATE_ID`.

The template uses E2B's TypeScript SDK, so local template builds require Node.js in addition to the E2B CLI.

## Smoke Verification

There is an env-gated smoke test for the adapter lifecycle:

```bash
cd backend
go test -tags e2bsmoke ./internal/sandbox/e2b
```

Required env vars:

- `E2B_API_KEY`
- `E2B_TEMPLATE_ID`

The smoke test verifies:

- sandbox create
- file upload
- command execution
- file download
- sandbox destroy
