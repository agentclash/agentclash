# Production on AWS (single EC2 host)

Production runs on one EC2 host with Docker Compose, a private RDS PostgreSQL
database and a self-hosted Temporal server. This page is the map; the detail
lives in the files it links. Actual account IDs, endpoints, secret names and
operational evidence are kept in a private operator checkpoint and are not
recorded in this repository.

## Topology

- **Compute:** one EC2 instance (`t3a.large` in the planned shape) with a
  retained data volume for the cache. One Elastic IP, no load balancer, no NAT
  gateway.
- **Database:** a private Single-AZ RDS PostgreSQL instance. The application
  database and the two Temporal stores (persistence and visibility) live in it.
  Runtime roles are separate from schema-owner roles and cannot create schema
  objects.
- **Services:** defined in [`deploy/aws/compose.yaml`](../../deploy/aws/compose.yaml).
  Long-running services are `caddy` (public TLS edge, ports 80/443), `api`,
  `worker`, `terminal`, `temporal` and `valkey`. One-off jobs sit behind the
  `admin` profile: `app-schema`, `temporal-schema`, `temporal-admin`,
  `database-admin`, `cache-admin`. All images are selected by digest.
- **Hardening:** containers run read-only with all capabilities dropped, no
  Docker socket and no AWS credentials. Restart policy is `no`; an operator
  restarts writers through the release flow, never automatically.
- **Elsewhere:** the Next.js frontend stays on Vercel, object storage on R2 and
  sandboxes on E2B. None of these run on the host.

Temporal is the self-hosted server in this stack (`temporal:7233`, namespace
`agentclash-prod`, mTLS). The API and worker connect to it with the settings in
[temporal-client.md](temporal-client.md). Valkey provides the cache and Redis
pub/sub with TLS and per-service ACL users.

## Where configuration lives

| What | Where |
| --- | --- |
| Compose stack, memory caps, networks | `deploy/aws/compose.yaml` |
| Caddy, Temporal and Valkey config, admission fences | `deploy/aws/config/` |
| Host scripts (`host.py`, `backup.py`, `restore.py`, `certificates.py`) | `deploy/aws/scripts/` |
| systemd units (platform, backup and monitor timers, firewall) | `deploy/aws/systemd/` |
| CloudFormation stacks (network, state, host, command, delivery) | `deploy/aws/cloudformation/` |
| Runtime secrets | AWS Secrets Manager, one JSON secret per recipient, referenced by exact VersionId from `/etc/agentclash/host.json` on the host |
| Image digests and release manifest | `deploy/aws/images.lock.json`, `deploy/aws/release.example.json`, private S3 bucket |

Secrets are staged onto tmpfs by the host scripts and exported inside each
container's process; they never appear in Compose files, GitHub variables or
user data. The full recipient table is in
[`deploy/aws/README.md`](../../deploy/aws/README.md).

## Releases and deploys

1. A PR runs `aws-checks.yml`; the aggregate **Release checks** status gates
   merges to `main`.
2. `aws-release.yml` rebuilds and scans the application and maintained platform
   images, pushes them to private ECR and writes an immutable release manifest
   (`releases/<digest>.json`) to a private S3 bucket.
3. `aws-deploy.yml` (or a human SSO operator) calls one of two fixed SSM
   documents with only the 64-character manifest hash. The host driver takes
   the deployment lock, runs migrations, stops and replaces the services and
   waits for readiness. Deploy leaves intake closed; promotion is a separate,
   approved step.

Approvals, drain checks, recovery markers and promotion history are described in
[`delivery/README.md`](../../delivery/README.md). Draining and stopping the API
and worker is covered by [maintenance.md](maintenance.md).

## Operations

- **Host setup, restart, rebuild and recovery:** see the "Initial platform
  setup" and "Maintenance, restart and recovery" sections of
  [`deploy/aws/README.md`](../../deploy/aws/README.md).
- **Backups:** RDS automated backups (14 days) plus a daily Valkey snapshot to
  private S3; `backup.py` and `restore.py` handle offline backups and restores.
- **Certificates:** Caddy renews public certificates itself; the private CA for
  Temporal and Valkey is managed with `certificates.py`.
- **Verification history:** [`deploy/aws/VERIFICATION.md`](../../deploy/aws/VERIFICATION.md)
  records the original local verification; later image and platform checks are in
  [`delivery/PLATFORM-VERIFICATION.md`](../../delivery/PLATFORM-VERIFICATION.md).

## Related

- [maintenance.md](maintenance.md): historical Railway to AWS cutover runbook.
- [temporal-client.md](temporal-client.md): API and worker Temporal connection settings.
- [worker-scaling.md](worker-scaling.md): worker concurrency settings.
