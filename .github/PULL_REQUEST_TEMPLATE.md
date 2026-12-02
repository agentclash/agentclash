<!-- Thanks for contributing to AgentClash! Keep PRs focused. -->

## What & why

<!-- What does this change and why? Link any related issue (e.g. Closes #123). -->

## Type

<!-- Conventional Commit type used in the title: fix / feat / feat! / docs / chore / ci / refactor / test -->

## Areas touched

- [ ] Backend (`backend/`)
- [ ] CLI (`cli/`)
- [ ] Runtime (`runtime/`)
- [ ] Frontend (`web/`)
- [ ] Docs / other

## Verification

<!-- How did you test this? Paste commands/output. -->

- [ ] `make check` (or the per-module `make check-*` target) passes for every part I touched
- [ ] Tests added/updated (happy path and a failure path where applicable)
- [ ] If a backend route changed, `docs/api-server/openapi.yaml` is updated
- [ ] If DB queries changed, `sqlc generate` was run
- [ ] If a backend/CLI change touches the shared engine, `make check-runtime` passes
- [ ] If an Agent Skill changed, `make cli-skills-snapshot` was run

## Contributor License Agreement

<!-- See CONTRIBUTOR_LICENSE_AGREEMENT.md. Checking the box below records your agreement to the CLA. -->

- [ ] I have read and agree to the project CLA (CONTRIBUTOR_LICENSE_AGREEMENT.md), and I have the right to submit these contributions under it

## Notes for reviewers

<!-- Anything reviewers should focus on, follow-ups, or known gaps. -->
