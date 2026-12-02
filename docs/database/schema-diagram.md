# Database Schema Diagram

Purpose: explain the current database in one place, visually and in product terms.

This doc reflects the migration set in [`backend/db/migrations`](../../backend/db/migrations) through `00101_challenge_input_set_owner.sql` (151 application tables). The diagrams below were generated from the schema produced by applying every migration in order, so later drops and renames are already accounted for. Only relationships are drawn, not columns; read the migrations or `backend/internal/repository/sqlc/` for column detail.

The schema is too large for one diagram, so it is split by domain. Foreign keys to `organizations`, `workspaces` and `users` are omitted outside the tenancy diagram. Cardinality follows the key's nullability and uniqueness: `|o` on the parent side means the reference is optional, and `o|` on the child side means at most one child row.

## 1. The Main Spine

This is the shortest way to understand the whole schema:

```mermaid
flowchart LR
    O[Organization]
    W[Workspace]
    AB[Agent Build]
    AD[Agent Deployment]
    CP[Challenge Pack Version]
    R[Run]
    RA[Run Agent]
    EV[Run Events]
    SC[Scorecards]
    PB[Publication]
    PS[Public Run Snapshot]

    O --> W
    W --> AB
    AB --> AD
    CP --> R
    W --> R
    R --> RA
    AD --> RA
    RA --> EV
    RA --> SC
    R --> PB
    PB --> PS
```

Mental model:

- `Organization` is the billing and ownership root.
- `Workspace` is the private operating boundary.
- `Agent Build` is the thing the customer defines.
- `Agent Deployment` is the runnable target.
- `Run` is one benchmark experiment.
- `Run Agent` is one participant inside that run.
- telemetry, replay, and scorecards hang off `Run Agent`.
- public content is derived later through `Publication`.

## 2. Tenancy, identity and integrations

Who owns private data, and how people and tools authenticate.

```mermaid
erDiagram
    USERS ||--o{ CLI_TOKENS : user_id
    CLI_TOKENS |o--o{ DEVICE_AUTH_CODES : cli_token_id
    USERS |o--o{ DEVICE_AUTH_CODES : user_id
    ORGANIZATION_GITHUB_INSTALLATIONS ||--o{ GITHUB_INSTALLATION_REPOSITORIES : organization_github_installation_id
    BILLING_SUBSCRIPTIONS |o--o{ ORGANIZATION_ENTITLEMENTS : source_subscription_id
    ORGANIZATIONS ||--o{ ORGANIZATION_ENTITLEMENTS : organization_id
    ORGANIZATIONS ||--o{ ORGANIZATION_GITHUB_INSTALLATIONS : organization_id
    USERS |o--o{ ORGANIZATION_GITHUB_INSTALLATIONS : installed_by_user_id
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : organization_id
    USERS ||--o{ ORGANIZATION_MEMBERSHIPS : user_id
    ORGANIZATION_GITHUB_INSTALLATIONS ||--o{ WORKSPACE_GITHUB_INSTALLATION_BINDINGS : organization_github_installation_id
    ORGANIZATIONS ||--o{ WORKSPACE_GITHUB_INSTALLATION_BINDINGS : organization_id
    USERS |o--o{ WORKSPACE_GITHUB_INSTALLATION_BINDINGS : created_by_user_id
    WORKSPACES ||--o{ WORKSPACE_GITHUB_INSTALLATION_BINDINGS : workspace_id
    ORGANIZATION_MEMBERSHIPS ||--o{ WORKSPACE_MEMBERSHIPS : user_id
    ORGANIZATIONS ||--o{ WORKSPACE_MEMBERSHIPS : organization_id
    WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : workspace_id
    USERS |o--o{ WORKSPACE_SECRETS : created_by
    WORKSPACES ||--o{ WORKSPACE_SECRETS : workspace_id
    ORGANIZATIONS ||--o{ WORKSPACES : organization_id
```

Edges to `organizations`, `workspaces` and `users` are drawn only in this diagram; every other domain diagram omits them for readability.

Mental model:

- private data is always scoped through `organization_id` and usually `workspace_id`
- most child tables carry composite foreign keys (for example `(workspace_id, organization_id)`) so a row cannot point across tenants
- `cli_tokens` and `device_auth_codes` back CLI login; `workspace_secrets` holds BYOK provider keys and other workspace secrets
- GitHub App installations belong to an organization and are bound to workspaces through `workspace_github_installation_bindings`
- `organization_entitlements` records the plan limits derived from billing

Tables: `cli_tokens`, `device_auth_codes`, `github_installation_repositories`, `organization_entitlements`, `organization_github_installations`, `organization_memberships`, `organizations`, `users`, `workspace_github_installation_bindings`, `workspace_memberships`, `workspace_secrets`, `workspaces`.

## 3. Challenge catalog

What exactly is being tested.

```mermaid
erDiagram
    CHALLENGE_PACKS ||--o{ CHALLENGE_IDENTITIES : challenge_pack_id
    CHALLENGE_INPUT_SETS ||--o{ CHALLENGE_INPUT_ITEMS : challenge_input_set_id
    CHALLENGE_PACK_VERSION_CHALLENGES ||--o{ CHALLENGE_INPUT_ITEMS : challenge_pack_version_id
    CHALLENGE_PACK_VERSIONS ||--o{ CHALLENGE_INPUT_SETS : challenge_pack_version_id
    CHALLENGE_PACK_VERSIONS |o--o{ CHALLENGE_PACK_DRAFTS : last_published_version_id
    CHALLENGE_PACKS |o--o{ CHALLENGE_PACK_DRAFTS : challenge_pack_id
    CHALLENGE_IDENTITIES ||--o{ CHALLENGE_PACK_VERSION_CHALLENGES : challenge_identity_id
    CHALLENGE_PACK_VERSIONS ||--o{ CHALLENGE_PACK_VERSION_CHALLENGES : challenge_pack_version_id
    CHALLENGE_PACKS ||--o{ CHALLENGE_PACK_VERSIONS : challenge_pack_id
```

Mental model:

- `challenge_packs` is the long-lived benchmark family; `challenge_pack_versions` freezes a runnable version
- `challenge_identities` is the stable identity of one challenge across versions
- `challenge_input_sets` and `challenge_input_items` freeze the input corpus a run uses
- `challenge_pack_drafts` holds in-progress authoring state; `challenge_pieces` are reusable workspace-scoped building blocks with no foreign keys to other catalog tables

Tables: `challenge_identities`, `challenge_input_items`, `challenge_input_sets`, `challenge_pack_drafts`, `challenge_pack_version_challenges`, `challenge_pack_versions`, `challenge_packs`, `challenge_pieces`.

## 4. Agents, providers and tools

What system is being evaluated.

```mermaid
erDiagram
    AGENT_BUILD_VERSIONS ||--o{ AGENT_BUILD_VERSION_KNOWLEDGE_SOURCES : agent_build_version_id
    KNOWLEDGE_SOURCES ||--o{ AGENT_BUILD_VERSION_KNOWLEDGE_SOURCES : knowledge_source_id
    AGENT_BUILD_VERSIONS ||--o{ AGENT_BUILD_VERSION_TOOLS : agent_build_version_id
    TOOLS ||--o{ AGENT_BUILD_VERSION_TOOLS : tool_id
    AGENT_BUILDS ||--o{ AGENT_BUILD_VERSIONS : agent_build_id
    AGENT_BUILD_VERSIONS ||--o{ AGENT_DEPLOYMENT_SNAPSHOTS : source_agent_build_version_id
    AGENT_DEPLOYMENTS ||--o{ AGENT_DEPLOYMENT_SNAPSHOTS : agent_deployment_id
    PROVIDER_ACCOUNTS |o--o{ AGENT_DEPLOYMENT_SNAPSHOTS : source_provider_account_id
    ROUTING_POLICIES |o--o{ AGENT_DEPLOYMENT_SNAPSHOTS : source_routing_policy_id
    RUNTIME_PROFILES ||--o{ AGENT_DEPLOYMENT_SNAPSHOTS : source_runtime_profile_id
    SPEND_POLICIES |o--o{ AGENT_DEPLOYMENT_SNAPSHOTS : source_spend_policy_id
    AGENT_BUILD_VERSIONS ||--o{ AGENT_DEPLOYMENTS : current_build_version_id
    AGENT_BUILDS ||--o{ AGENT_DEPLOYMENTS : agent_build_id
    PROVIDER_ACCOUNTS |o--o{ AGENT_DEPLOYMENTS : provider_account_id
    ROUTING_POLICIES |o--o{ AGENT_DEPLOYMENTS : routing_policy_id
    RUNTIME_PROFILES ||--o{ AGENT_DEPLOYMENTS : runtime_profile_id
    SPEND_POLICIES |o--o{ AGENT_DEPLOYMENTS : spend_policy_id
    AGENT_DEPLOYMENT_SNAPSHOTS ||--o{ CONNECTOR_SNAPSHOTS : snapshot_id
```

Mental model:

- `agent_builds` is the customer-facing definition; `agent_build_versions` are its immutable versions
- `tools` and `knowledge_sources` are reusable resources attached to a build version
- `agent_deployments` is the runnable target; `agent_deployment_snapshots` freeze the exact execution context a run uses
- `runtime_profiles`, `provider_accounts`, `routing_policies` and `spend_policies` are the dependencies a deployment points at, tenant-validated
- the old `model_aliases` catalog was dropped in `00061`
- `connector_snapshots` freezes the connector configuration for connector-backed (external) agents

Tables: `agent_build_version_knowledge_sources`, `agent_build_version_tools`, `agent_build_versions`, `agent_builds`, `agent_deployment_snapshots`, `agent_deployments`, `connector_snapshots`, `knowledge_sources`, `provider_accounts`, `routing_policies`, `runtime_profiles`, `spend_policies`, `tools`.

## 5. Runs, replay and scoring

The execution core.

```mermaid
erDiagram
    RUN_AGENTS |o--o{ ARTIFACTS : run_agent_id
    RUNS |o--o{ ARTIFACTS : run_id
    RUN_AGENTS ||--o{ CALIBRATION_REVIEWS : run_agent_id
    EVAL_SESSIONS |o--o{ CASE_RESULTS : eval_session_id
    EVAL_SETS |o--o{ CASE_RESULTS : eval_set_id
    RUN_AGENTS ||--o{ CASE_RESULTS : run_agent_id
    RUNS ||--o{ CASE_RESULTS : run_id
    CONNECTOR_SNAPSHOTS ||--o{ CONNECTOR_DISPATCHES : snapshot_id
    RUN_AGENTS ||--o{ CONNECTOR_DISPATCHES : run_agent_id
    RUN_AGENTS ||--o{ CONNECTOR_RUN_DEADLINES : run_agent_id
    CHALLENGE_PACK_VERSIONS |o--o{ EVALUATION_SPECS : challenge_pack_version_id
    RUN_AGENTS ||--o{ HOSTED_EVENT_RECEIPTS : run_agent_id
    RUN_AGENTS ||--o{ HOSTED_RUN_EXECUTIONS : run_agent_id
    RUNS ||--o{ HOSTED_RUN_EXECUTIONS : run_id
    RUN_AGENTS ||--o{ HOSTED_TERMINAL_NOTIFICATIONS : run_agent_id
    RUNS ||--o{ HOSTED_TERMINAL_NOTIFICATIONS : run_id
    CHALLENGE_IDENTITIES |o--o{ JUDGE_RESULTS : challenge_identity_id
    EVALUATION_SPECS ||--o{ JUDGE_RESULTS : evaluation_spec_id
    RUN_AGENTS ||--o{ JUDGE_RESULTS : run_agent_id
    WORKSPACE_REGRESSION_CASES |o--o{ JUDGE_RESULTS : regression_case_id
    EVALUATION_SPECS ||--o{ LLM_JUDGE_RESULTS : evaluation_spec_id
    RUN_AGENTS ||--o{ LLM_JUDGE_RESULTS : run_agent_id
    CHALLENGE_IDENTITIES |o--o{ METRIC_RESULTS : challenge_identity_id
    EVALUATION_SPECS ||--o{ METRIC_RESULTS : evaluation_spec_id
    RUN_AGENTS ||--o{ METRIC_RESULTS : run_agent_id
    WORKSPACE_REGRESSION_CASES |o--o{ METRIC_RESULTS : regression_case_id
    RUN_AGENTS ||--o{ MULTI_TURN_HUMAN_TURNS : run_agent_id
    RUN_AGENTS ||--o{ MULTI_TURN_RUN_AGENT_FLAGS : run_agent_id
    RUNS ||--o{ MULTI_TURN_RUN_AGENT_FLAGS : run_id
    REPORT_SNAPSHOTS ||--o{ REPORT_SNAPSHOT_NOTES : snapshot_id
    ARTIFACTS |o--o{ RUN_AGENT_REPLAYS : artifact_id
    RUN_AGENTS ||--o{ RUN_AGENT_REPLAYS : run_agent_id
    EVALUATION_SPECS ||--o{ RUN_AGENT_SCORECARDS : evaluation_spec_id
    RUN_AGENTS ||--o{ RUN_AGENT_SCORECARDS : run_agent_id
    RUN_AGENTS ||--o{ RUN_AGENT_STATUS_HISTORY : run_agent_id
    AGENT_DEPLOYMENT_SNAPSHOTS |o--o{ RUN_AGENTS : agent_deployment_snapshot_id
    AGENT_DEPLOYMENTS |o--o{ RUN_AGENTS : agent_deployment_id
    RUNS ||--o{ RUN_AGENTS : run_id
    CHALLENGE_IDENTITIES ||--o{ RUN_CASE_SELECTIONS : challenge_identity_id
    RUNS ||--o{ RUN_CASE_SELECTIONS : run_id
    WORKSPACE_REGRESSION_CASES |o--o{ RUN_CASE_SELECTIONS : regression_case_id
    RUN_COMPARISONS ||--o{ RUN_COMPARISON_RELEASE_GATES : run_comparison_id
    RUN_AGENTS |o--o{ RUN_COMPARISONS : baseline_run_agent_id
    RUNS ||--o{ RUN_COMPARISONS : baseline_run_id
    RUNS ||--o{ RUN_COST_SUMMARIES : run_id
    ARTIFACTS |o--o{ RUN_EVENTS : artifact_id
    RUN_AGENTS ||--o{ RUN_EVENTS : run_agent_id
    RUNS ||--o{ RUN_EVENTS : run_id
    ARTIFACTS |o--o{ RUN_REPLAYS : artifact_id
    RUNS ||--o{ RUN_REPLAYS : run_id
    EVALUATION_SPECS ||--o{ RUN_SCORECARDS : evaluation_spec_id
    RUN_AGENTS |o--o{ RUN_SCORECARDS : winning_run_agent_id
    RUNS ||--o{ RUN_SCORECARDS : run_id
    RUNS ||--o{ RUN_STATUS_HISTORY : run_id
    CHALLENGE_INPUT_SETS |o--o{ RUNS : challenge_input_set_id
    CHALLENGE_PACK_VERSIONS |o--o{ RUNS : challenge_pack_version_id
    EVAL_SESSIONS |o--o{ RUNS : eval_session_id
    CASE_RESULTS |o--o{ SCAN_FINDINGS : case_result_id
    EVAL_SETS ||--o{ SCAN_FINDINGS : eval_set_id
```

Mental model:

- `runs` is the experiment envelope and `run_agents` is one participant lane inside it
- raw telemetry lands in `run_events`; `run_replays` and `run_agent_replays` are indexed summaries, not the raw trace
- `evaluation_specs` define scoring; `judge_results`, `llm_judge_results` and `metric_results` are per-run-agent outputs, rolled up in `run_agent_scorecards` and `run_scorecards`
- `case_results` and `run_case_selections` hold per-case outcomes and which cases a run covers
- `run_comparisons` and `run_comparison_release_gates` compare runs and gate releases; `report_snapshots` and `report_snapshot_notes` freeze shareable reports
- `hosted_*` and `connector_*` tables track hosted-external and connector executions and their callbacks
- `multi_turn_human_turns`, `multi_turn_run_agent_flags` and `calibration_reviews` support multi-turn and human calibration
- `run_cost_summaries` stores per-run cost rollups; `scan_findings` stores findings from scan-type runs

Tables: `artifacts`, `calibration_reviews`, `case_results`, `connector_dispatches`, `connector_run_deadlines`, `evaluation_specs`, `hosted_event_receipts`, `hosted_run_executions`, `hosted_terminal_notifications`, `judge_results`, `llm_judge_results`, `metric_results`, `multi_turn_human_turns`, `multi_turn_run_agent_flags`, `report_snapshot_notes`, `report_snapshots`, `run_agent_replays`, `run_agent_scorecards`, `run_agent_status_history`, `run_agents`, `run_case_selections`, `run_comparison_release_gates`, `run_comparisons`, `run_cost_summaries`, `run_events`, `run_replays`, `run_scorecards`, `run_status_history`, `runs`, `scan_findings`.

## 6. Eval sets, datasets, playgrounds and regressions

Reusable evaluation collections, example data and regression tracking.

```mermaid
erDiagram
    CHALLENGE_PACK_VERSIONS ||--o{ DATASET_BASELINES : challenge_pack_version_id
    DATASET_VERSION_INPUT_SETS |o--o{ DATASET_BASELINES : dataset_version_input_set_id
    DATASET_VERSIONS ||--o{ DATASET_BASELINES : dataset_version_id
    DATASETS ||--o{ DATASET_BASELINES : dataset_id
    RUNS ||--o{ DATASET_BASELINES : run_id
    DATASET_VERSION_INPUT_SETS ||--o{ DATASET_EVAL_RUNS : dataset_version_input_set_id
    DATASET_VERSIONS ||--o{ DATASET_EVAL_RUNS : dataset_version_id
    DATASETS ||--o{ DATASET_EVAL_RUNS : dataset_id
    RUNS ||--o{ DATASET_EVAL_RUNS : run_id
    DATASET_EXAMPLES |o--o{ DATASET_EXAMPLE_REVISIONS : example_id
    DATASET_VERSIONS |o--o{ DATASET_EXAMPLE_REVISIONS : version_id
    DATASETS ||--o{ DATASET_EXAMPLE_REVISIONS : dataset_id
    ARTIFACTS |o--o{ DATASET_EXAMPLES : artifact_id
    DATASETS ||--o{ DATASET_EXAMPLES : dataset_id
    RUNS |o--o{ DATASET_EXAMPLES : source_run_id
    DATASET_VERSIONS |o--o{ DATASET_GENERATION_JOBS : version_id
    DATASETS ||--o{ DATASET_GENERATION_JOBS : dataset_id
    DATASET_GENERATION_JOBS ||--o{ DATASET_GENERATION_REJECTIONS : job_id
    CHALLENGE_INPUT_ITEMS ||--o{ DATASET_INPUT_ITEM_LINKS : challenge_input_item_id
    DATASET_EXAMPLES ||--o{ DATASET_INPUT_ITEM_LINKS : dataset_example_id
    DATASET_VERSION_INPUT_SETS ||--o{ DATASET_INPUT_ITEM_LINKS : dataset_version_input_set_id
    DATASET_VERSIONS |o--o{ DATASET_REGRESSION_SUITE_LINKS : synced_version_id
    DATASETS ||--o{ DATASET_REGRESSION_SUITE_LINKS : dataset_id
    WORKSPACE_REGRESSION_SUITES ||--o{ DATASET_REGRESSION_SUITE_LINKS : regression_suite_id
    DATASET_EXAMPLES |o--o{ DATASET_TRACE_CANDIDATES : promoted_example_id
    DATASET_TRACE_IMPORTS ||--o{ DATASET_TRACE_CANDIDATES : import_id
    DATASETS ||--o{ DATASET_TRACE_CANDIDATES : dataset_id
    RUN_AGENTS |o--o{ DATASET_TRACE_CANDIDATES : source_run_agent_id
    RUNS |o--o{ DATASET_TRACE_CANDIDATES : source_run_id
    ARTIFACTS |o--o{ DATASET_TRACE_IMPORTS : artifact_id
    DATASETS ||--o{ DATASET_TRACE_IMPORTS : dataset_id
    DATASET_EXAMPLE_REVISIONS ||--o{ DATASET_VERSION_EXAMPLES : revision_id
    DATASET_EXAMPLES ||--o{ DATASET_VERSION_EXAMPLES : example_id
    DATASET_VERSIONS ||--o{ DATASET_VERSION_EXAMPLES : version_id
    CHALLENGE_IDENTITIES ||--o{ DATASET_VERSION_INPUT_SETS : challenge_identity_id
    CHALLENGE_INPUT_SETS ||--o{ DATASET_VERSION_INPUT_SETS : challenge_input_set_id
    CHALLENGE_PACK_VERSIONS ||--o{ DATASET_VERSION_INPUT_SETS : challenge_pack_version_id
    DATASET_VERSIONS ||--o{ DATASET_VERSION_INPUT_SETS : dataset_version_id
    DATASETS ||--o{ DATASET_VERSION_INPUT_SETS : dataset_id
    DATASETS ||--o{ DATASET_VERSIONS : dataset_id
    CHALLENGE_PACK_VERSIONS |o--o{ DATASETS : default_challenge_pack_version_id
    EVAL_SESSIONS ||--o{ EVAL_SESSION_ADMISSIONS : eval_session_id
    EVAL_SESSIONS ||--o{ EVAL_SESSION_RESULTS : eval_session_id
    EVAL_SETS ||--o{ EVAL_SET_RESULTS : eval_set_id
    EVAL_SESSIONS ||--o{ EVAL_SET_SESSIONS : eval_session_id
    EVAL_SETS ||--o{ EVAL_SET_SESSIONS : eval_set_id
    PLAYGROUND_EXPERIMENTS ||--o{ PLAYGROUND_EXPERIMENT_RESULTS : playground_experiment_id
    PLAYGROUND_TEST_CASES ||--o{ PLAYGROUND_EXPERIMENT_RESULTS : playground_test_case_id
    PLAYGROUNDS ||--o{ PLAYGROUND_EXPERIMENTS : playground_id
    PROVIDER_ACCOUNTS ||--o{ PLAYGROUND_EXPERIMENTS : provider_account_id
    PLAYGROUNDS ||--o{ PLAYGROUND_TEST_CASES : playground_id
    CHALLENGE_IDENTITIES ||--o{ WORKSPACE_REGRESSION_CASES : source_challenge_identity_id
    CHALLENGE_INPUT_SETS |o--o{ WORKSPACE_REGRESSION_CASES : source_challenge_input_set_id
    CHALLENGE_PACK_VERSIONS ||--o{ WORKSPACE_REGRESSION_CASES : source_challenge_pack_version_id
    RUN_AGENT_REPLAYS |o--o{ WORKSPACE_REGRESSION_CASES : source_replay_id
    RUN_AGENTS |o--o{ WORKSPACE_REGRESSION_CASES : source_run_agent_id
    RUNS |o--o{ WORKSPACE_REGRESSION_CASES : source_run_id
    WORKSPACE_REGRESSION_SUITES ||--o{ WORKSPACE_REGRESSION_CASES : suite_id
    RUN_AGENTS ||--o{ WORKSPACE_REGRESSION_PROMOTIONS : source_run_agent_id
    RUNS ||--o{ WORKSPACE_REGRESSION_PROMOTIONS : source_run_id
    WORKSPACE_REGRESSION_CASES ||--o{ WORKSPACE_REGRESSION_PROMOTIONS : workspace_regression_case_id
    CHALLENGE_PACKS ||--o{ WORKSPACE_REGRESSION_SUITES : source_challenge_pack_id
```

Mental model:

- `eval_sets`, `eval_sessions` and their result and admission tables group runs into repeatable multi-run evaluations
- `datasets` are versioned (`dataset_versions`) collections of `dataset_examples`, with revisions, baselines, eval runs, trace imports and generation jobs
- `workspace_regression_suites`, `workspace_regression_cases` and `workspace_regression_promotions` turn failures into permanent regression cases
- `playgrounds` and `playground_experiments` are the interactive experiment surface
- `workspace_ci_profiles` stores CI gating settings per workspace (no foreign keys beyond the workspace)

Tables: `dataset_baselines`, `dataset_eval_runs`, `dataset_example_revisions`, `dataset_examples`, `dataset_generation_jobs`, `dataset_generation_rejections`, `dataset_input_item_links`, `dataset_regression_suite_links`, `dataset_trace_candidates`, `dataset_trace_imports`, `dataset_version_examples`, `dataset_version_input_sets`, `dataset_versions`, `datasets`, `eval_session_admissions`, `eval_session_results`, `eval_sessions`, `eval_set_results`, `eval_set_sessions`, `eval_sets`, `playground_experiment_results`, `playground_experiments`, `playground_test_cases`, `playgrounds`, `workspace_ci_profiles`, `workspace_regression_cases`, `workspace_regression_promotions`, `workspace_regression_suites`.

## 7. Public projection

Public data is derived from private data; it is not the same row becoming public.

```mermaid
erDiagram
    ARENAS ||--o{ ARENA_SUBMISSIONS : arena_id
    CHALLENGE_PACK_VERSIONS ||--o{ ARENA_SUBMISSIONS : challenge_pack_version_id
    PUBLIC_AGENT_PROFILES ||--o{ ARENA_SUBMISSIONS : public_agent_profile_id
    PUBLICATIONS |o--o{ ARENA_SUBMISSIONS : source_publication_id
    ARENAS ||--o{ LEADERBOARD_ENTRIES : arena_id
    CHALLENGE_IDENTITIES |o--o{ LEADERBOARD_ENTRIES : challenge_identity_id
    CHALLENGE_PACK_VERSIONS ||--o{ LEADERBOARD_ENTRIES : challenge_pack_version_id
    PUBLIC_RUN_SNAPSHOTS ||--o{ LEADERBOARD_ENTRIES : public_run_snapshot_id
    ARENA_SUBMISSIONS |o--o{ PUBLIC_RUN_SNAPSHOTS : arena_submission_id
    ARTIFACTS |o--o{ PUBLIC_RUN_SNAPSHOTS : replay_artifact_id
    CHALLENGE_IDENTITIES |o--o{ PUBLIC_RUN_SNAPSHOTS : challenge_identity_id
    CHALLENGE_PACK_VERSIONS ||--o{ PUBLIC_RUN_SNAPSHOTS : challenge_pack_version_id
    PUBLIC_AGENT_PROFILES ||--o{ PUBLIC_RUN_SNAPSHOTS : public_agent_profile_id
    PUBLICATIONS ||--o{ PUBLIC_RUN_SNAPSHOTS : publication_id
    PUBLIC_AGENT_PROFILES ||--o{ PUBLICATIONS : public_agent_profile_id
    RUN_AGENTS |o--o{ PUBLICATIONS : run_agent_id
    RUNS ||--o{ PUBLICATIONS : run_id
    RUN_AGENTS ||--o{ WORKSPACE_ARENA_TASKS : left_run_agent_id
    RUN_AGENTS ||--o{ WORKSPACE_ARENA_VOTES : winner_run_agent_id
    WORKSPACE_ARENA_TASKS ||--o{ WORKSPACE_ARENA_VOTES : task_id
```

Mental model:

- `publications` is the deliberate act of exposing a private result; `public_run_snapshots` is the sanitized public result
- `public_agent_profiles` is the public identity, separate from private build and deployment rows
- `arenas`, `arena_submissions` and `leaderboard_entries` hold submissions and derived rankings
- `workspace_arena_tasks` and `workspace_arena_votes` hold human pairwise review tasks created after eligible runs
- `public_share_links` is keyed polymorphically by `resource_type` and `resource_id` (no foreign key to the target)

Tables: `arena_submissions`, `arenas`, `leaderboard_entries`, `public_agent_profiles`, `public_run_snapshots`, `public_share_links`, `publications`, `workspace_arena_tasks`, `workspace_arena_votes`.

## 8. Billing and usage

Plans, payments and metering.

```mermaid
erDiagram
    RUNS |o--o{ WORKSPACE_SPEND_LEDGER : last_run_id
    SPEND_POLICIES ||--o{ WORKSPACE_SPEND_LEDGER : spend_policy_id
```

Mental model:

- `billing_*` tables are keyed by `organization_id` without enforced foreign keys to `organizations`; they mirror the payment provider's customers, subscriptions, checkout intents, trial grants and webhook events
- `workspace_spend_ledger` records per-run spend against a `spend_policy`
- `workspace_usage_windows` counts races per workspace per time window

Tables: `billing_accounts`, `billing_checkout_intents`, `billing_subscriptions`, `billing_trial_grants`, `billing_webhook_events`, `workspace_spend_ledger`, `workspace_usage_windows`.

## 9. Agent harnesses and tryouts

Harness-based agent execution and public agent tryouts.

```mermaid
erDiagram
    AGENT_HARNESS_EXECUTIONS ||--o{ AGENT_HARNESS_EXECUTION_EVENTS : agent_harness_execution_id
    ARTIFACTS |o--o{ AGENT_HARNESS_EXECUTION_EVENTS : artifact_id
    AGENT_HARNESS_EXECUTIONS ||--o{ AGENT_HARNESS_EXECUTION_STATUS_HISTORY : agent_harness_execution_id
    AGENT_HARNESS_EXECUTIONS |o--o{ AGENT_HARNESS_EXECUTIONS : retry_of_execution_id
    AGENT_HARNESSES ||--o{ AGENT_HARNESS_EXECUTIONS : agent_harness_id
    EVALUATION_SPECS |o--o{ AGENT_HARNESS_EXECUTIONS : evaluation_spec_id
    RUN_AGENTS |o--o{ AGENT_HARNESS_EXECUTIONS : run_agent_id
    RUNS |o--o{ AGENT_HARNESS_EXECUTIONS : run_id
    AGENT_HARNESS_EXECUTIONS ||--o{ AGENT_HARNESS_FAILURE_ANNOTATIONS : agent_harness_execution_id
    AGENT_HARNESS_SUITE_VERSIONS ||--o{ AGENT_HARNESS_SUITE_TASKS : agent_harness_suite_version_id
    AGENT_HARNESS_SUITES ||--o{ AGENT_HARNESS_SUITE_VERSIONS : agent_harness_suite_id
    AGENT_TRYOUTS ||--o{ AGENT_TRYOUT_EVENTS : agent_tryout_id
    AGENT_TRYOUTS ||--o{ AGENT_TRYOUT_TURNS : agent_tryout_id
    AGENT_TRYOUTS |o--o{ AGENT_TRYOUTS : parent_tryout_id
    RUNS |o--o{ AGENT_TRYOUTS : run_id
```

Mental model:

- `agent_harnesses` are definitions; `agent_harness_suites`, `agent_harness_suite_versions` and `agent_harness_suite_tasks` group tasks
- `agent_harness_executions` (with status history, events and failure annotations) run a harness and can bridge to a `run`
- `agent_tryouts`, `agent_tryout_turns` and `agent_tryout_events` record try-before-you-race sessions, including turn leases and parent lineage

Tables: `agent_harness_execution_events`, `agent_harness_execution_status_history`, `agent_harness_executions`, `agent_harness_failure_annotations`, `agent_harness_suite_tasks`, `agent_harness_suite_versions`, `agent_harness_suites`, `agent_harnesses`, `agent_tryout_events`, `agent_tryout_turns`, `agent_tryouts`.

## 10. Vibe

The guided authoring and evaluation product: sessions, drafts, operations, credits and evidence.

```mermaid
erDiagram
    VIBE_OPERATIONS ||--o{ VIBE_ATTEMPTS : operation_id
    VIBE_OPERATIONS ||--o{ VIBE_CASE_RESULTS : operation_id
    VIBE_CREDIT_CHECKOUTS |o--o{ VIBE_CREDIT_PAYMENT_EVENTS : checkout_id
    VIBE_SESSIONS ||--o{ VIBE_CYCLE_QUOTES : session_id
    VIBE_CYCLE_QUOTES ||--o{ VIBE_CYCLE_STEPS : cycle_id
    VIBE_OPERATIONS ||--o{ VIBE_CYCLE_STEPS : operation_id
    VIBE_SESSIONS |o--o{ VIBE_ENQUIRIES : session_id
    VIBE_EVAL_DRAFTS |o--o{ VIBE_EVAL_CONVERSATIONS : active_draft_id
    CHALLENGE_PACK_VERSIONS |o--o{ VIBE_EVAL_DRAFTS : published_challenge_pack_version_id
    CHALLENGE_PACKS |o--o{ VIBE_EVAL_DRAFTS : published_challenge_pack_id
    VIBE_EVAL_CONVERSATIONS ||--o{ VIBE_EVAL_DRAFTS : conversation_id
    VIBE_SESSIONS ||--o{ VIBE_EVALUATION_CONTEXTS : chat_id
    VIBE_OPERATIONS |o--o{ VIBE_EVENTS : operation_id
    VIBE_SESSIONS ||--o{ VIBE_EVENTS : session_id
    VIBE_SESSIONS ||--o{ VIBE_EVIDENCE_RECEIPTS : session_id
    VIBE_SESSIONS ||--o{ VIBE_GRADE_REVIEWS : session_id
    VIBE_ACCOUNTS ||--o{ VIBE_GRANTS : account_id
    VIBE_SESSIONS ||--o{ VIBE_IMPORT_ORIGINALS : session_id
    VIBE_SESSIONS ||--o{ VIBE_INPUTS : session_id
    VIBE_SESSIONS ||--o{ VIBE_OPERATIONS : session_id
    VIBE_OPERATIONS ||--o{ VIBE_OUTBOX : operation_id
    VIBE_SESSIONS ||--o{ VIBE_PACK_SOURCES : session_id
    CHALLENGE_INPUT_ITEMS ||--o{ VIBE_PUBLISHED_CASE_BINDINGS : published_case_id
    CHALLENGE_PACK_VERSIONS ||--o{ VIBE_PUBLISHED_CASE_BINDINGS : challenge_pack_version_id
    VIBE_PACK_SOURCES ||--o{ VIBE_PUBLISHED_CASE_BINDINGS : draft_id
    VIBE_ACCOUNTS ||--o{ VIBE_RESERVATIONS : account_id
    VIBE_OPERATIONS ||--o{ VIBE_RESERVATIONS : operation_id
    AGENT_BUILD_VERSIONS |o--o{ VIBE_SAVED_ARTIFACTS : build_version_id
    AGENT_BUILDS |o--o{ VIBE_SAVED_ARTIFACTS : build_id
    CHALLENGE_PACK_DRAFTS ||--o{ VIBE_SAVED_ARTIFACTS : draft_id
    VIBE_OPERATIONS |o--o{ VIBE_SAVED_ARTIFACTS : baseline_operation_id
    VIBE_SESSIONS ||--o{ VIBE_SAVED_ARTIFACTS : session_id
    VIBE_SESSIONS ||--o{ VIBE_SAVED_BRIEFS : session_id
    VIBE_OPERATIONS ||--o{ VIBE_SAVED_CHECKS : baseline_operation_id
    VIBE_SESSIONS ||--o{ VIBE_SAVED_CHECKS : session_id
    VIBE_SDK_REPORTS ||--o{ VIBE_SDK_PROMOTIONS : report_id
    VIBE_SESSIONS ||--o{ VIBE_SDK_PROMOTIONS : session_id
    VIBE_SESSIONS ||--o{ VIBE_SDK_REPORTS : session_id
    CHALLENGE_PACK_DRAFTS |o--o{ VIBE_SESSIONS : saved_draft_id
    VIBE_OPERATIONS ||--o{ VIBE_VALIDATION_REVIEWS : operation_id
    VIBE_SESSIONS ||--o{ VIBE_VALIDATION_REVIEWS : session_id
```

Mental model:

- `vibe_sessions`, `vibe_eval_drafts` and `vibe_eval_conversations` hold authoring state
- `vibe_operations`, `vibe_attempts`, `vibe_outbox` and `vibe_events` track durable work and its delivery
- `vibe_credit_*`, `vibe_grants`, `vibe_reservations` and `vibe_cycle_*` cover credits and evaluation cycles
- `vibe_saved_*`, `vibe_sdk_*`, `vibe_evidence_receipts` and review tables hold saved results and evidence
- `vibe_enquiries` stores contact enquiries
- `vibe_input_staging`, `vibe_input_workers`, `vibe_credit_reviews` and `vibe_disabled_profiles` have no foreign keys to other tables

Tables: `vibe_accounts`, `vibe_attempts`, `vibe_case_results`, `vibe_credit_checkouts`, `vibe_credit_payment_events`, `vibe_credit_reviews`, `vibe_cycle_quotes`, `vibe_cycle_steps`, `vibe_disabled_profiles`, `vibe_enquiries`, `vibe_eval_conversations`, `vibe_eval_drafts`, `vibe_evaluation_contexts`, `vibe_events`, `vibe_evidence_receipts`, `vibe_grade_reviews`, `vibe_grants`, `vibe_import_originals`, `vibe_input_staging`, `vibe_input_workers`, `vibe_inputs`, `vibe_operations`, `vibe_outbox`, `vibe_pack_sources`, `vibe_published_case_bindings`, `vibe_reservations`, `vibe_saved_artifacts`, `vibe_saved_briefs`, `vibe_saved_checks`, `vibe_sdk_promotions`, `vibe_sdk_reports`, `vibe_sessions`, `vibe_validation_reviews`.

## 11. Migration Layout

The foundation was written as eight domain-grouped files:

1. [`00001_extensions_and_helpers.sql`](../../backend/db/migrations/00001_extensions_and_helpers.sql)
2. [`00002_identity_and_tenancy.sql`](../../backend/db/migrations/00002_identity_and_tenancy.sql)
3. [`00003_challenge_catalog.sql`](../../backend/db/migrations/00003_challenge_catalog.sql)
4. [`00004_provider_infrastructure.sql`](../../backend/db/migrations/00004_provider_infrastructure.sql)
5. [`00005_agent_registry.sql`](../../backend/db/migrations/00005_agent_registry.sql)
6. [`00006_run_orchestration.sql`](../../backend/db/migrations/00006_run_orchestration.sql)
7. [`00007_replay_and_scoring.sql`](../../backend/db/migrations/00007_replay_and_scoring.sql)
8. [`00008_publication_and_arena.sql`](../../backend/db/migrations/00008_publication_and_arena.sql)

That order is the implementation order too:

`tenancy -> challenge catalog -> agent definition -> execution -> replay/scoring -> public projection`

`00009` through `00101` are incremental. By topic:

- hosted and connector execution: `00009`, `00090`
- comparison, scoring and judges: `00010`, `00011`, `00014`, `00020_scorecard_passed_column`, `00021_llm_judge_results`, `00022`, `00064`, `00092`
- agent spec and registry fixes: `00012`, `00013`, `00019`, `00038`, `00045`, `00048`, `00061` (drops the model alias catalog), `00069_provider_account_base_url`
- challenge authoring: `00015`, `00046`, `00062`, `00063`, `00101`
- workspace secrets, spend and CLI auth: `00016`, `00020_spend_tracking`, `00021_cli_auth`, `00095`
- playgrounds, datasets and regressions: `00017`, `00023`-`00025`, `00037`, `00050`-`00055`
- eval sessions and eval sets: `00026`, `00027`, `00065`-`00067`, `00091`
- public sharing and race context: `00028`, `00029`, `00030`, `00069_indexable_public_share_links`
- billing and entitlements: `00031`, `00036_billing_trial_grants`, `00098`, `00099`
- agent harnesses: `00032`-`00034`, `00039`, `00041_agent_harness_execution_run_bridge`, `00042`-`00044`
- GitHub App and CI: `00035`, `00036_run_ci_metadata`, `00040`, `00068`
- membership invites: `00041_membership_invite_tokens`
- multi-turn, calibration and arena tasks: `00047`
- agent tryouts: `00056`-`00060`, `00096`, `00097`, `00100`
- Vibe: `00049`, `00070`-`00089`, `00093`, `00094`

Some numbers are shared by two files (`00020`, `00021`, `00036`, `00041`, `00069`); goose orders them by full filename.
