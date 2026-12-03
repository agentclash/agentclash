# MCP acquisition attribution test contract

## Functional behavior

- The first tagged landing for `chatgpt`, `claude_web`, `claude_code`,
  `codex`, or `cursor` sets the corresponding `acquisition_channel`.
  Existing `claude` referrals remain `claude` and mean unspecified Claude
  surface. Missing and unsupported sources remain `unknown`.
- Later landing or authentication parameters cannot replace the first touch
  during its existing 30-day lifetime. Existing storage validation and
  pseudonymous identity rules still apply.
- Cohorts group the same referral values and never infer observed host from
  acquisition. Only `claude` and `codex` remain recognized CLI host markers.
- New-account cohorts retain the existing seven-day observation window.
  Exclude QA/internal account IDs and sample events through the existing
  reviewed exclusions. Count imported evidence separately from hosted runs.

## Unit tests

- Exercise each accepted source through the browser's first-touch entry
  point, including preservation across a later landing and auth callback.
- Exercise unsupported source variants, malformed input, unknown attribution,
  and existing first-touch expiry.

## Integration and functional tests

- Execute generated cohort queries against synthetic signup and committed
  report-import events. Verify new source groups, unknown fallback, unchanged
  observed hosts, signup and receipt deduplication, and reviewed exclusions.
- Mutate the changed classification and aggregation boundaries in isolation.
  Use reproducible seeded input cases against meaningful survivors and extend
  regular tests where coverage is missing.

## Smoke tests

- GET the public Vibe configuration and the tagged report continuation. Verify
  the supported refund report v2 tuple and a successful landing response.
- Build the PostHog query manifest in dry-run mode without credentials.

## E2E tests

- In a deployed environment with PostHog viewer access, use an approved
  disposable account from a fresh browser to follow a tagged continuation
  through signup, explicit report import, and report reopening. Confirm the
  original tag, canonical UUID, one signup, one committed import, and no new
  signup on re-login. Verify the QA account is excluded from customer cohorts.
- Report this separately from synthetic acceptance. The first mature customer
  cohort requires seven full days of observed production coverage.

## Manual checks

```sh
curl -fsS https://api.agentclash.dev/v1/vibe/config |
  jq -e '.sdk_report_import_formats | any(.envelope_version == 1 and .source_kind == "eval_report" and .source_schema_version == 2)'
curl -fsSI 'https://www.agentclash.dev/vibe-evals?start=improve&source=local-report&utm_source=chatgpt'
node --test scripts/posthog/cohorts.test.mjs
node scripts/posthog/provision-dashboard.mjs --dry-run --config scripts/posthog/cohort-example.json
```
