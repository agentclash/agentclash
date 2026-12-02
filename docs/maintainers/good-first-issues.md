# Curated "good first issue" candidates

A ready-to-file worklist for maintainers. These are **proposals** — skim each,
confirm the pointers still hold, then file the ones you like. Each is small,
well-scoped, and has explicit acceptance criteria so a newcomer can finish it
without a back-and-forth.

File one with the GitHub CLI. The `area:*` labels are live — `area:backend`,
`area:cli`, `area:web`, `area:runtime`, `area:docs`, `area:ci`, `area:other`:

```bash
gh issue create \
  --title "Add an Examples block to agentclash --help" \
  --label "good first issue" --label "area:cli" \
  --body-file - <<'EOF'
...acceptance criteria from below...
EOF
```

> Aim to keep **8–12 open** at any time. When the pool runs low, refresh it — see
> `docs/maintainers/growth-checklist.md`.

---

## CLI

### 2. Add an "Examples" block to `agentclash --help`
**Labels:** `good first issue`, `area:cli`
**Context:** Top-level help lists commands but no end-to-end example.
**Acceptance:** Root command shows 2–3 copy-pasteable examples (auth → eval start → scorecard); existing CLI tests still pass.

## CI / tooling

### 3. Lint the example challenge packs in CI
**Labels:** `good first issue`, `area:ci`
**Context:** `examples/challenge-packs/*.yaml` (12 packs) aren't validated, so they
can silently drift from the schema.
**Acceptance:** A CI job (or step) runs `agentclash challenge-pack validate` (or schema
validation) over every example; fails on an invalid pack.

### 4. Add an `.editorconfig`
**Labels:** `good first issue`, `area:other`
**Context:** No `.editorconfig`, so indentation/charset varies by editor.
**Acceptance:** Root `.editorconfig` (tabs for Go and Makefiles, 2-space YAML/JSON, final newline, UTF-8); matches existing files so it produces no diff churn.

## Docs

### 5. Cross-link the zero-key dev profile from the docs site
**Labels:** `good first issue`, `area:docs`
**Context:** CONTRIBUTING now documents the "runs with zero API keys" profile; the
docs site self-host page doesn't mention it.
**Acceptance:** Self-host / getting-started docs link the zero-key profile and the tiered setup.

### 6. Add a "deeper smoke test" option to `make doctor`
**Labels:** `good first issue`, `area:backend`, `area:docs`
**Context:** `make doctor` aliases the local-stack ownership and health status.
`scripts/dev/curl-create-run.sh` can additionally exercise a real create-run
flow.
**Acceptance:** An opt-in flag/target (e.g. `make doctor DEEP=1`) runs the curl smoke test and reports pass/fail; documented.
