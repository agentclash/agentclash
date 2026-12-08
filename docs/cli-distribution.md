# CLI Distribution

AgentClash ships the CLI through GitHub Releases first. npm packages, Homebrew, and installer scripts consume those release assets.

## User Install Paths

npm (any OS with Node 18+):

```bash
npm i -g agentclash
# or
npx agentclash --help
```

The root `agentclash` package carries only a small JS shim; the correct prebuilt binary is installed from one of the six per-platform optional dependencies (`@agentclash/cli-<platform>-<arch>`). No postinstall scripts run.

macOS and Linux package manager after the tap is populated by a release:

```bash
brew install --cask agentclash/tap/agentclash
```

Linux/macOS fallback script:

```bash
curl -fsSL https://raw.githubusercontent.com/agentclash/agentclash/main/scripts/install/install.sh | sh
```

Windows fallback script (use this when npm is not a fit for the machine):

```powershell
irm https://raw.githubusercontent.com/agentclash/agentclash/main/scripts/install/install.ps1 | iex
```

Direct downloads:

```text
https://github.com/agentclash/agentclash/releases
```

## Script Installer Options

Install a specific release:

```bash
curl -fsSL https://raw.githubusercontent.com/agentclash/agentclash/main/scripts/install/install.sh | VERSION=v0.1.2 sh
```

Install to a specific directory:

```bash
curl -fsSL https://raw.githubusercontent.com/agentclash/agentclash/main/scripts/install/install.sh | INSTALL_DIR="$HOME/bin" sh
```

Windows equivalents:

```powershell
$env:VERSION = "v0.1.2"
$env:INSTALL_DIR = "$HOME\bin"
irm https://raw.githubusercontent.com/agentclash/agentclash/main/scripts/install/install.ps1 | iex
```

Both scripts verify the downloaded archive against the release `checksums.txt` file before installing.

## Uninstall

Script install on Linux/macOS:

```bash
rm -f /usr/local/bin/agentclash ~/.local/bin/agentclash
```

Script install on Windows:

```powershell
Remove-Item "$env:LOCALAPPDATA\agentclash\bin\agentclash.exe"
```

Homebrew:

```bash
brew uninstall --cask agentclash/tap/agentclash
```

npm install:

```bash
npm uninstall -g agentclash
```

## Shell Completion

`agentclash completion <shell>` prints a completion script to stdout for
`bash`, `zsh`, `fish`, or `powershell`. An unknown or missing shell exits
non-zero. Homebrew and the install scripts do not place completions
automatically — run the one-liner for your shell:

```bash
# Bash
agentclash completion bash | sudo tee /etc/bash_completion.d/agentclash > /dev/null
# Zsh (ensure `autoload -U compinit && compinit` is in ~/.zshrc)
agentclash completion zsh > "${fpath[1]}/_agentclash"
# fish
agentclash completion fish > ~/.config/fish/completions/agentclash.fish
# PowerShell (add to your $PROFILE to persist)
agentclash completion powershell | Out-String | Invoke-Expression
```

Interactive tab-completion of commands and flags works automatically once the
script is sourced.

## Release Flow

Stable releases are not cut on every merge. Release Please watches releasable `fix:`, `feat:`, and `feat!:` commits that touch `cli/` and opens a version bump PR for that CLI stream. Installer-only, docs-only, and release-config-only changes do not open a stable CLI release by themselves. Merging that release PR creates the `v*` tag, and the tag-triggered GoReleaser workflow publishes archives, checksums, Homebrew metadata, and npm packages.

The release PR merges automatically. `.github/workflows/release-please.yml` runs on every push to `main`. It turns on auto-merge for the open release PR with `RELEASE_PLEASE_TOKEN`, and it rebases the PR when `main` moves, because strict status checks block a PR that is behind. The PR merges as soon as the required "Release checks" passes. A release PR changes only `cli/CHANGELOG.md`, `.github/.release-please-manifest.json` and the release line in the root `README.md`, so `delivery/changes.py` selects only the CLI checks for it.

To hold releases, set the repository variable `CLI_RELEASE_AUTOMERGE` to `false`, then run `gh pr merge <pr-number> --disable-auto` on the open release PR. Delete the variable to turn the automatic merge on again.

Use these commit prefixes for the CLI release stream:

```text
fix: patch release
feat: minor release
feat!: major release
```

### Release status on the website and README

The root `README.md` has one line with the latest CLI version and date, marked `x-release-please-version-date`. Release Please rewrites it in each release PR through the `/README.md` extra file in `.github/release-please-config.json`. `cli/release_status_test.go` fails if that line, the manifest and `cli/CHANGELOG.md` disagree.

The homepage note, the homepage JSON-LD `softwareVersion`, `/md`, `/llms.txt` and `/llms-full.txt` read the newest heading of `cli/CHANGELOG.md` from the deployed web bundle. Vercel deploys every push to `main`, including the release PR merge, so the site shows the new version once that deploy finishes. If the Vercel status on the release merge commit failed (for example "Deployment rate limited"), the site keeps the previous version until the next successful production deploy.

After a release, check that production matches the manifest:

```bash
jq -r .cli .github/.release-please-manifest.json
curl -s https://www.agentclash.dev/llms.txt | grep 'Latest CLI release'
```

If the versions differ, redeploy the latest `main` commit in Vercel.

### npm page content

The npm page of the `agentclash` package shows `npm/cli/README.md`. At release time, `scripts/publish-npm/assemble.mjs` copies that file and `npm/cli/AGENTS.md` into the root package. The platform packages get `npm/platforms/template/README.md`.

npm shows the README of the latest published version. A change to these files appears on npm only after the next CLI release. These files are outside `cli/`, so a change to them does not start a release.

Main-branch CLI merges also run the snapshot workflow. Snapshot artifacts are uploaded to the workflow run and are intentionally not a stable release channel.

### Changelog hygiene (merge commits)

Because PRs land as merge commits (not squashes), GitHub copies the PR's conventional title into the merge commit body. Release Please then parses both the branch commit and the `Merge pull request …` commit, so each PR's headline change appears **twice** in the generated `CHANGELOG.md` (and the GitHub Release notes) — once per commit, with two different SHAs. Follow-up commits pushed onto the same branch are unaffected; only a PR's lead commit duplicates.

Avoid it either way:

- **At merge time** — drop the conventional line from the merge body so only the branch commit carries it:

  ```bash
  gh pr merge <pr-number> --merge --subject "Merge pull request #<pr-number>" --body ""
  ```

- **At release time** — the release PR merges automatically, so there is no review step. Delete the duplicate lines from the GitHub Release notes after the release, keeping the non-merge (branch) commit of each pair.

## Maintainer Setup

Before advertising package-manager installs as live, make sure these external pieces exist:

- `agentclash/homebrew-tap` with a writable default branch.
- `HOMEBREW_TAP_TOKEN`, a PAT or GitHub App token that can push to `agentclash/homebrew-tap`.
- `RELEASE_PLEASE_TOKEN`, a PAT or GitHub App token for Release Please. Do not use the default `GITHUB_TOKEN` for this, because tags created by `GITHUB_TOKEN` do not trigger the downstream GoReleaser workflow.

### npm setup (one-time)

The `publish-npm` job in `.github/workflows/release-cli.yml` uses npm Trusted Publishing — no long-lived `NPM_TOKEN` secret is needed. Trusted Publishing requires the package to already exist on npm, so the first publish has to happen manually. The bootstrap flow:

1. Reserve the package names on npm:
   - unscoped root: `agentclash`
   - scope: `@agentclash` (create the org)
2. Create a granular, publish-only npm token scoped to `agentclash` + `@agentclash/*` with a 7-day expiry.
3. Locally, from a clean checkout of a `v*` tag:
   ```bash
   (cd cli && go run github.com/goreleaser/goreleaser/v2@latest release --snapshot --clean)
   node scripts/publish-npm/assemble.mjs v0.0.0-bootstrap cli/dist
   for p in npm-out/platforms/*/; do NODE_AUTH_TOKEN=$TOKEN npm publish "$p" --access=public; done
   NODE_AUTH_TOKEN=$TOKEN npm publish npm-out/cli --access=public
   ```
4. In the npm web UI, configure Trusted Publishing on each of the seven packages (root + six platform packages), pointing at repo `agentclash/agentclash` and workflow `.github/workflows/release-cli.yml`.
5. On the `agentclash` package and the `@agentclash` scope, enable "Require 2FA / disallow tokens" so future publishes must come through the trusted workflow.
6. Revoke the bootstrap token.

From then on, every tag-triggered release publishes through the workflow with provenance attestations emitted automatically.

## Local Verification

```bash
cd cli
go test -short -race -count=1 ./...
goreleaser check
goreleaser release --snapshot --clean
```

From the repository root:

```bash
sh -n scripts/install/install.sh
```

npm packaging rehearsal (against the snapshot GoReleaser just produced):

```bash
node scripts/publish-npm/assemble.mjs v0.0.0-rehearse cli/dist
for p in npm-out/platforms/*/ npm-out/cli; do (cd "$p" && npm pack --dry-run); done
# End-to-end install check (on macOS arm64 host, adjust triple to match):
(cd npm-out/platforms/darwin-arm64 && npm pack --pack-destination /tmp)
(cd npm-out/cli && npm pack --pack-destination /tmp)
mkdir /tmp/ac-scratch && cd /tmp/ac-scratch && npm init -y \
  && npm i /tmp/agentclash-cli-darwin-arm64-*.tgz /tmp/agentclash-*.tgz \
  && ./node_modules/.bin/agentclash version
```
