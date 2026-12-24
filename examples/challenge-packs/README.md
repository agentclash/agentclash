# Example challenge packs

These packs are examples for local validation and learning. They are not production workloads.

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
