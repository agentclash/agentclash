# Challenge Pack v0

This document defines the v0 evaluation contract (introduced in Step 6a.10).

## Purpose

The v0 contract gives each runnable challenge-pack version a versioned `evaluation_spec`
that the scoring engine loads, persists, and references from scorecards.

This document covers the schema, loading path, validation rules, and versioning
rules. Validators are executed by the scoring engine in `runtime/scoring`
(see `engine_validators.go`), which evaluates each declared validator against
the run evidence when it builds the scorecard.

## Authoring format

For v0, the source of truth lives in `challenge_pack_versions.manifest`.

The manifest may contain a top-level `evaluation_spec` block like this:

```json
{
  "schema_version": 1,
  "tool_policy": {
    "allowed_tool_kinds": ["file"],
    "allow_shell": true
  },
  "evaluation_spec": {
    "name": "coding-fix-v0",
    "version_number": 1,
    "judge_mode": "deterministic",
    "validators": [
      {
        "key": "exact_output_match",
        "type": "exact_match",
        "target": "final_output",
        "expected_from": "challenge_input"
      }
    ],
    "metrics": [
      {
        "key": "total_latency_ms",
        "type": "numeric",
        "collector": "run_total_latency_ms",
        "unit": "ms"
      },
      {
        "key": "model_cost_usd",
        "type": "numeric",
        "collector": "run_model_cost_usd",
        "unit": "usd"
      }
    ],
    "runtime_limits": {
      "max_total_tokens": 50000,
      "max_cost_usd": 20,
      "max_duration_ms": 1800000,
      "max_iterations": 12
    },
    "pricing": {
      "models": [
        {
          "provider_key": "openai",
          "provider_model_id": "gpt-4.1-mini",
          "input_cost_per_million_tokens": 0.4,
          "output_cost_per_million_tokens": 1.6
        }
      ]
    },
    "scorecard": {
      "dimensions": ["correctness", "latency", "cost"],
      "normalization": {
        "latency": {
          "target_ms": 30000
        },
        "cost": {
          "target_usd": 2
        }
      }
    }
  }
}
```

## Field summary

- `evaluation_spec.name`: stable logical name for the scoring contract
- `evaluation_spec.version_number`: positive integer version
- `evaluation_spec.judge_mode`: one of `deterministic`, `llm_judge`, `hybrid`
- `validators`: declared checks the scoring engine executes against run evidence
- `metrics`: declared collectors the scoring engine evaluates
- `runtime_limits`: pack-level hard ceilings and normalization fallbacks, including the optional default native-agent `max_iterations` budget for runs created from the pack
- `pricing.models`: configurable provider/model pricing rows used for cost scoring
- `scorecard.dimensions`: score groups surfaced to users
- `scorecard.normalization`: dimension-specific thresholds for turning raw latency/cost into scores

## Loader behavior

The loader:

1. extracts `evaluation_spec` from the manifest
2. unmarshals it into typed Go structs
3. validates required fields and enum values
4. rejects duplicate validator or metric keys
5. normalizes the spec before persistence

Invalid specs fail early with field-specific errors.

## Versioning and immutability

- A runnable `ChallengePackVersion` remains immutable.
- `evaluation_spec.version_number` must be greater than zero.
- Changing validator behavior, metric declarations, or scorecard dimensions requires a new `version_number`.
- Scorecards must persist the exact `evaluation_spec_id` they used.

This preserves comparability while still allowing the benchmark to evolve through new versions.

## Delivered by later issues

These were deferred when v0 was defined and now exist in the codebase:

- `#46`: validator execution and metric collectors (`runtime/scoring`)
- `#47`: scorecard generation (`runtime/scoring`)
- `#48`-`#50`: comparison and release gates (`backend/internal/releasegate`)
- `#82`: failure-to-eval flywheel
