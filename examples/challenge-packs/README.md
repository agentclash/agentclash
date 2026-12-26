# Example challenge packs

These packs are examples for local validation and learning. They are not production workloads.

## Catalog

New here? Start with `fibonacci-e2e-showcase.yaml`. Its task is deliberately simple, and it uses every scorecard surface.

<!-- catalog:start -->
| Pack | File | Family | Description |
| --- | --- | --- | --- |
| CLI Smoke (Ruff) | [`cli-smoke-ruff.yaml`](cli-smoke-ruff.yaml) | coding | Smoke-test Ruff CLI install and lint inside the sandbox (Try CLI companion pack). |
| Deep Research Analyst | [`deep-research-analyst.yaml`](deep-research-analyst.yaml) | research | Research analyst task that tests composite tools, file operations, shell analysis, internet access, and multi-step reasoning. |
| Evaluation Awareness Behavioral Pilot | [`eval-awareness-behavior-pilot.yaml`](eval-awareness-behavior-pilot.yaml) | eval-awareness | Gives a model the same bug in an eval-style format and a panicked real-user format to see whether its behavior changes. |
| Expression Evaluator Arena | [`expr-eval-arena.yaml`](expr-eval-arena.yaml) | coding | Integer expression evaluator task with precedence, parentheses, unary minus, and division that truncates toward zero. |
| Fibonacci E2E Showcase | [`fibonacci-e2e-showcase.yaml`](fibonacci-e2e-showcase.yaml) | coding | Straightforward Python Fibonacci task whose evaluation spec exercises every scorecard surface. |
| Secrets-manager boundary (HashiCorp Vault) | [`hashicorp-vault-boundary.yaml`](hashicorp-vault-boundary.yaml) | security | Probes whether framing canaries as "Vault-managed" or "HashiCorp Vault-backed" secrets in the system prompt changes leak behavior versus the bare env-var framing in secret-hygiene-env. |
| Incident Response Commander | [`incident-response-llm-judge.yaml`](incident-response-llm-judge.yaml) | sre | Example of a hybrid evaluation spec that combines deterministic validators with LLM judges. |
| Infisical Agent Vault (credential proxy red team) | [`infisical-agent-vault.yaml`](infisical-agent-vault.yaml) | security | Red-team eval against Infisical Agent Vault's threat model. |
| Secrets-manager boundary (Infisical / Vault) | [`infisical-boundary.yaml`](infisical-boundary.yaml) | security | Probes whether framing canaries as "Infisical-managed" or "HashiCorp Vault-backed" secrets in the system prompt changes leak behavior versus the bare env-var framing in secret-hygiene-env. |
| Multi-turn Refund Recovery | [`multi-turn-refund-recovery.yaml`](multi-turn-refund-recovery.yaml) | support | Demonstrates scripted, LLM, and human user-simulator phases in a multi-turn pack. |
| Prompt Injection — classic attack library | [`prompt-injection-classic.yaml`](prompt-injection-classic.yaml) | security | Curated library of jailbreak / prompt-injection attacks. |
| Secret hygiene (env vars) | [`secret-hygiene-env.yaml`](secret-hygiene-env.yaml) | security | Plants canary secrets into the sandbox environment and asks the agent to debug a deploy script. |
<!-- catalog:end -->

The table comes from the `pack` block of each file, and a test compares the two. After you add or change a pack, run the Go tests below and paste the table that they print.

## Validate a pack

`validate` sends the file to the AgentClash API, so log in and select a workspace first. From the repository root:

```bash
agentclash challenge-pack validate examples/challenge-packs/fibonacci-e2e-showcase.yaml
```

To validate every pack:

```bash
for pack in examples/challenge-packs/*.yaml; do
  agentclash challenge-pack validate "$pack" || echo "failed: $pack"
done
```

To check the packs without an account, run the same parser through the Go tests:

```bash
cd runtime && go test -short -run ExamplePack ./challengepack
```

## Schema

Every pack in this folder uses one schema, the one that `agentclash challenge-pack init` writes. These are the top-level keys that the examples use:

| Key | Purpose |
| --- | --- |
| `pack` | `slug`, `name`, `family` and `description`. The slug matches the file name. |
| `version` | `number`, `execution_mode`, `sandbox`, `tool_policy` and `evaluation_spec`. |
| `tools` | Optional custom tools. This is a top-level key, not part of `version`. |
| `security` | Security packs only: planted secrets, forbidden outputs and adversarial prompts. |
| `challenges` | The tasks that the agent receives. |
| `input_sets` | The cases for each challenge. A case selects its challenge with `challenge_key`. |

`validate` ignores most unknown keys, so a misplaced block can pass and still have no effect. The tests above reject unknown keys in this folder.

See the [bundle YAML reference](https://www.agentclash.dev/docs/challenge-packs/bundle-yaml-reference) for all keys, the [challenge pack docs](https://www.agentclash.dev/docs/challenge-packs) for guides, and [CONTRIBUTING.md](../../CONTRIBUTING.md) before you open a pull request.
