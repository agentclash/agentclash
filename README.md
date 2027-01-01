![AgentClash banner](docs/assets/agentclash-readme-banner.png)

# AgentClash

AgentClash is an open-source AI agent evaluation and benchmarking platform that runs the same task head-to-head across models and agents. It includes a CLI and a CI release gate.

[Website](https://www.agentclash.dev) | [Docs](https://www.agentclash.dev/docs) | [Quickstart](https://www.agentclash.dev/docs/getting-started/quickstart) | [Challenge Packs](https://www.agentclash.dev/docs/challenge-packs) | [CI Gates](https://www.agentclash.dev/docs/guides/ci-cd-agent-gates) | [Changelog](https://www.agentclash.dev/changelog)

Latest CLI release: [v3.1.2](https://github.com/agentclash/agentclash/releases/latest), dated 2026-12-24 in [cli/CHANGELOG.md](cli/CHANGELOG.md). <!-- x-release-please-version-date -->

[![npm version](https://img.shields.io/npm/v/agentclash?logo=npm&color=cb3837)](https://www.npmjs.com/package/agentclash)
[![License: MIT](https://img.shields.io/github/license/agentclash/agentclash?color=blue)](LICENSE)
[![CLI CI](https://github.com/agentclash/agentclash/actions/workflows/cli.yml/badge.svg)](https://github.com/agentclash/agentclash/actions/workflows/cli.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/agentclash/agentclash/badge)](https://scorecard.dev/viewer/?uri=github.com/agentclash/agentclash)
[![GitHub stars](https://img.shields.io/github/stars/agentclash/agentclash?style=flat&logo=github)](https://github.com/agentclash/agentclash)

**Community:** [Website](https://www.agentclash.dev) · [Discussions](https://github.com/agentclash/agentclash/discussions) · [@AgentClashDev](https://x.com/AgentClashDev)

## Quickstart

Run the CLI from npm against the hosted API. Log in by opening the verification link on your workstation, then select a workspace and check its setup:

```bash
npx agentclash@latest auth login --device
npx agentclash@latest link
npx agentclash@latest doctor
```

Once the workspace has a challenge pack and a deployment, start an eval and follow its progress:

```bash
npx agentclash@latest eval start --follow
```

If the workspace is empty, scaffold and publish a pack first:

```bash
agentclash challenge-pack init support-eval.yaml
agentclash challenge-pack validate support-eval.yaml
agentclash challenge-pack publish support-eval.yaml
agentclash eval start --pack support-eval --follow
```

Or start from a ready-made pack in [`examples/challenge-packs/`](examples/challenge-packs/) (12 included):

```bash
agentclash challenge-pack validate examples/challenge-packs/fibonacci-e2e-showcase.yaml
```

Released binaries default to `https://api.agentclash.dev`. For an empty workspace, follow the [hosted quickstart](https://www.agentclash.dev/docs/getting-started/quickstart) to configure a provider, deployment, and pack. You can also [try an agent in the browser](https://www.agentclash.dev/tryouts).

## Features

- **Head-to-head evaluations:** Run models and agent harnesses on the same task with shared tools and constraints.
- **Challenge packs:** Define tasks, inputs, sandboxes, validators, and scoring in YAML. [Write a pack](https://www.agentclash.dev/docs/guides/write-a-challenge-pack) or explore [example packs](examples/challenge-packs/).
- **Replay and scorecards:** Inspect model and tool calls, artifacts, scores, and failure evidence. [Interpret results](https://www.agentclash.dev/docs/guides/interpret-results).
- **CI release gates:** Compare candidate runs with baselines and catch regressions before release. See [CI/CD agent gates](https://www.agentclash.dev/docs/guides/ci-cd-agent-gates) and [dataset CI gates](https://www.agentclash.dev/docs/guides/dataset-ci-gates).
- **Datasets and regression suites:** Curate examples and turn failures into repeatable checks. See the [datasets overview](https://www.agentclash.dev/docs/guides/datasets-overview).
- **Multi-turn and security evaluations:** Test conversations, prompt injection, and sandbox boundaries. See [multi-turn packs](https://www.agentclash.dev/docs/challenge-packs/multi-turn) and [security evaluation](https://www.agentclash.dev/docs/guides/security-evaluation).
- **Open source and self-hostable:** Use the MIT-licensed platform with the hosted API or [self-host it](https://www.agentclash.dev/docs/getting-started/self-host). [Agent Skills](https://www.agentclash.dev/docs/guides/use-with-ai-tools) help coding agents use the CLI.

<img width="1774" height="887" alt="AgentClash scorecard with overall score, comparison ranking, dimensions, and validators" src="https://github.com/user-attachments/assets/a8578daa-6a1e-4268-b1c9-5fef542d8ad7" />

<!-- TODO(demo): record an asciinema cast of `agentclash eval start --follow` and embed it here (see docs/maintainers/growth-checklist.md). -->

## AgentClash vs Braintrust / LangSmith / Promptfoo / Langfuse

Compare the tools by evaluation workflow, observability, sandboxes, and CI gates:

- [AgentClash vs Braintrust](https://www.agentclash.dev/compare/agentclash-vs-braintrust)
- [AgentClash vs LangSmith](https://www.agentclash.dev/compare/agentclash-vs-langsmith)
- [AgentClash vs Promptfoo](https://www.agentclash.dev/compare/agentclash-vs-promptfoo)
- [AgentClash vs Langfuse](https://www.agentclash.dev/compare/agentclash-vs-langfuse)
- [All comparisons](https://www.agentclash.dev/compare)

## CI And Release Gates

AgentClash can compare a candidate run against a baseline and fail CI when the candidate regresses.

```bash
agentclash ci init .agentclash/ci.yaml
agentclash ci validate .agentclash/ci.yaml --remote
agentclash ci run \
  --manifest .agentclash/ci.yaml \
  --json \
  --artifact-dir agentclash-artifacts
```

Use the bundled GitHub Action when you want PR comments and uploaded artifacts:

```yaml
- id: agentclash
  uses: agentclash/agentclash/.github/actions/agentclash-ci@main
  with:
    manifest: .agentclash/ci.yaml
    token: ${{ secrets.AGENTCLASH_TOKEN }}
    workspace: ${{ secrets.AGENTCLASH_WORKSPACE }}
```

`AGENTCLASH_TOKEN` is the automation token used by CI. Create one from a logged-in CLI with `agentclash auth tokens create --name github-actions`; it is shown once. `AGENTCLASH_WORKSPACE` is the workspace ID that should own the run and artifacts. For local CLI sessions, `agentclash link` can save the workspace; CI should pass both values explicitly through repository or organization secrets.

API URL resolution order is:

```text
--api-url > AGENTCLASH_API_URL > saved user config > default
```

For a one-off baseline-versus-candidate check, `agentclash compare gate --baseline <run-id> --candidate <run-id>` exits 0 on pass, 1 on fail, 2 on warn, and 3 on insufficient evidence.

Manifest gates, dataset gates, and release-gate policies are covered in [CI/CD agent gates](https://www.agentclash.dev/docs/guides/ci-cd-agent-gates) and [dataset CI gates](https://www.agentclash.dev/docs/guides/dataset-ci-gates).

## Agent Skills

AgentClash ships Agent Skills that teach coding agents how to use the CLI, read scorecards, author packs, and gate releases.

Install first-class integration skills with the CLI:

```bash
agentclash integration claude install
agentclash integration codex install
agentclash integration cursor install
agentclash integration claude doctor
```

Supported CLI integration hosts are `claude`, `codex`, `cursor`, `openclaw`, `hermes`, and `opencode`. GitHub CLI skill bundles for additional hosts are documented in [Use with AI tools](https://www.agentclash.dev/docs/guides/use-with-ai-tools).

## Local Development

AgentClash is a monorepo:

- `backend/` - Go API server and Temporal worker.
- `cli/` - Go CLI module published through the `agentclash` npm package.
- `web/` - Next.js marketing, app, and docs site.

Run CLI checks from `cli/`:

```bash
cd cli
go build ./...
go vet ./...
go test -short -race -count=1 ./...
```

For the full stack, start with [self-host](https://www.agentclash.dev/docs/getting-started/self-host), [local API development](docs/api-server/local-development.md), and the repo-specific guidance in [AGENTS.md](AGENTS.md).

## Contributing

New contributors are welcome — and **most contributions don't need the backend**.
Docs and web work need only Node + pnpm; CLI work needs only Go against the hosted
API. See [CONTRIBUTING.md](CONTRIBUTING.md) for the tiered setup, or
[open it in Codespaces](https://codespaces.new/agentclash/agentclash) for a
ready-to-code environment.

Looking for a first task? Check the
[`good first issue`](https://github.com/agentclash/agentclash/labels/good%20first%20issue)
label.

## Star AgentClash

If AgentClash is useful to you, please ⭐ the repo — it helps other teams find it.

[![Star History Chart](https://api.star-history.com/svg?repos=agentclash/agentclash&type=Date)](https://star-history.com/#agentclash/agentclash&Date)

## Contributors

Thanks to everyone who has contributed! ✨ See the
[contributors graph](https://github.com/agentclash/agentclash/graphs/contributors)
for the full list.

## Project

- [Contributing](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md)
- [CLI distribution](docs/cli-distribution.md)
- [License](LICENSE)

AgentClash is released under the [MIT License](LICENSE).
