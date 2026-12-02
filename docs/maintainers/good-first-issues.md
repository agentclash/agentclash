# Curated "good first issue" candidates

A ready-to-file worklist for maintainers. These are **proposals** — skim each,
confirm the pointers still hold, then file the ones you like. Each is small,
well-scoped, and has explicit acceptance criteria so a newcomer can finish it
without a back-and-forth.

## Before you file anything

- Re-verify every pointer below against current `main` — paths, labels, and
  commands drift.
- Search **both open and closed issues** (and Discussions) so you don't file a
  duplicate or something that already shipped.
- Check the currently open pool first: `good first issue` #1467 #1468 #1469 #1470
  #1471 #1472 #1473 #1474 and `help wanted` #1475 #1476 #1477 #1478. This list is a
  snapshot as of 2026-12-02; the label filter is the source of truth:
  https://github.com/agentclash/agentclash/labels/good%20first%20issue.

File one with the GitHub CLI. The `area:*` labels are live — `area:backend`,
`area:cli`, `area:web`, `area:runtime`, `area:docs`, `area:ci`, `area:other`:

```bash
gh issue create \
  --title "SUMMARY" \
  --label "good first issue" --label "area:<AREA>" \
  --body-file - <<'EOF'
...acceptance criteria from below...
EOF
```

> Aim to keep **8–12 open** at any time. When the pool runs low, refresh it — see
> `docs/maintainers/growth-checklist.md`.

---

## CLI

### 1. Add an "Examples" block to `agentclash --help`
**Labels:** `good first issue`, `area:cli`
**Context:** The root command (`cli/cmd/root.go`) has no `Example:` field, so
`agentclash --help` lists commands but not a copy-pasteable end-to-end example.
**Needs maintainer re-confirmation:** a previous, similar proposal was filed and
closed as not planned in Aug 2026 — confirm this is still wanted before filing.
**Acceptance:** Root command shows 2–3 copy-pasteable examples (auth → eval start → scorecard); existing CLI tests still pass.

## CI / tooling

### 2. Lint the example challenge packs in CI
**Labels:** `good first issue`, `area:ci`
**Context:** `examples/challenge-packs/*.yaml` (12 packs) aren't validated, so they
can silently drift from the schema; no workflow currently runs
`challenge-pack validate` over them. Overlaps with open issue #1478 (`help wanted`).
**Acceptance:** A CI job (or step) runs `agentclash challenge-pack validate` (or schema
validation) over every example; fails on an invalid pack.

### 3. Add an `.editorconfig`
**Labels:** `good first issue`, `area:other`
**Context:** No `.editorconfig`, so indentation/charset varies by editor.
**Acceptance:** Root `.editorconfig` (tabs for Go and Makefiles, 2-space YAML/JSON, final newline, UTF-8); matches existing files so it produces no diff churn.

## Docs

### 4. Add a "deeper smoke test" option to `make doctor`
**Labels:** `good first issue`, `area:backend`, `area:docs`
**Context:** `make doctor` aliases `make status` (local-stack ownership and health
status; see `doctor: status` in the Makefile). `scripts/dev/curl-create-run.sh`
can additionally exercise a real create-run flow.
**Acceptance:** An opt-in flag/target (e.g. `make doctor DEEP=1`) runs the curl smoke test and reports pass/fail; documented.
