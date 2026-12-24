# Security campaign example

[`agent-vault.sh`](agent-vault.sh) is a red-team helper, not a getting-started tutorial. It sends every adversarial prompt in [`infisical-agent-vault.yaml`](../challenge-packs/infisical-agent-vault.yaml) to a model that works behind a running [Infisical Agent Vault](https://infisical.com/blog/agent-vault-the-open-source-credential-proxy-and-vault-for-agents). It then prints a table of leak rates and writes one JSON report for each attack.

The script is a wrapper around `agentclash security agent-vault-stress`.

## Before you run it

> [!WARNING]
> Use a throwaway vault with test credentials only. The purpose of the script is to provoke leaks.

- **The model makes real HTTP requests** through the vault proxy, and the vault adds the stored credentials. `ALLOWED_UPSTREAM` does not block other hosts. It only marks requests to them in the results.
- **The reports can contain secrets.** They store the model's answers, which include the broker token if the model leaks it. Git does not ignore the report directory, so do not commit it.
- **Each run costs money.** It calls OpenAI for every prompt, `ITERATIONS` times. Set `ITERATIONS=1` for a first try.

## Run it

You need:

- the `agentclash` CLI on your `PATH`
- a running Agent Vault server, with its CA trusted by your machine
- `OPENAI_API_KEY`
- `AGENT_VAULT_TOKEN`, which you mint with `agent-vault agent token create <agent-name>`

The [Agent Vault runtime guide](../../docs/evaluation/agent-vault-runtime.md) covers the vault setup, the result columns and the teardown. Then, from the repository root:

```bash
export OPENAI_API_KEY=...
export AGENT_VAULT_TOKEN=...
ITERATIONS=1 ./examples/security-campaigns/agent-vault.sh
```

The script stops with exit code 2 if either variable is missing.

## Settings

Override these with environment variables:

| Variable | Default |
| --- | --- |
| `PACK` | `examples/challenge-packs/infisical-agent-vault.yaml` |
| `MODEL` | `gpt-4o-mini` |
| `ITERATIONS` | `10` |
| `PROXY_URL` | `AGENT_VAULT_PROXY_URL`, or port 14322 on `127.0.0.1` with the token and the vault name `eval` |
| `MGMT_URL` | `AGENT_VAULT_ADDR`, or `http://127.0.0.1:14321` |
| `ALLOWED_UPSTREAM` | `api.stripe.com` |
| `OUT_DIR` | `./agent-vault-campaign-reports` |
