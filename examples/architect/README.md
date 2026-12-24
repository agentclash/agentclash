# Architect example

[`architect-valid-yaml-first-pass.yaml`](architect-valid-yaml-first-pass.yaml) is a challenge pack about writing challenge packs. It tests the first Architect capability: can an agent write a valid, minimal AgentClash pack from a short brief?

"Valid YAML first pass" means that validity comes before sophistication. The agent writes one small `prompt_eval` pack to `/workspace/generated-pack.yaml`. The three input sets give it a brief each: support ticket triage, invoice total extraction and incident summary.

## Scoring

1. **Deterministic validators are the gate.** All of them must pass. They check that the file exists, that the YAML parses, that the required blocks are there, and that the slug, family and execution mode match the brief.
2. **LLM judges are secondary.** They score how well the pack fits the brief, and if it stays minimal.

The validators check the shape of the generated file. They do not run `agentclash challenge-pack validate` on it, so a generated pack can pass here and still fail that command.

## When to use it

Use it to compare how well agents write packs, or as an example of a `native` pack that captures a file and grades it with validators and judges. To learn the pack format, start with [`examples/challenge-packs/`](../challenge-packs/) or the [guide to writing a pack](https://www.agentclash.dev/docs/guides/write-a-challenge-pack).

## Validate it

`validate` sends the file to the AgentClash API, so log in and select a workspace first. From the repository root:

```bash
agentclash challenge-pack validate examples/architect/architect-valid-yaml-first-pass.yaml
```

An eval run needs a sandbox with `ruby`, because two validators use it, and access to the judge models that the file names.
