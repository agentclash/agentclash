import { PRICING_TIERS, type Tier } from "@/lib/pricing-data";

/** "Free $0 / month, Pro $49 / month, ..." built from the pricing source of truth. */
export function pricingSummary(tiers: readonly Tier[]): string {
  return tiers
    .map((tier) => {
      const { value, suffix } = tier.prices.monthly;
      return [tier.name, value, suffix].filter((part) => part.trim() !== "").join(" ");
    })
    .join(", ");
}

export const FACTUAL_PAGES = {
  press: {
    path: "/press",
    title: "Press and listing kit | AgentClash",
    description: "Copy-ready descriptions, facts, and fair comparisons for writers, list authors, and directories covering AgentClash.",
    sections: [
      { heading: "One line", body: "AgentClash is an open-source platform for evaluating AI agents on real tasks: it runs several models on the same task in isolated sandboxes, scores the full run, records the run for step-by-step replay, and can fail CI when a candidate breaches your regression thresholds." },
      { heading: "Short description", body: "AgentClash is an open-source (MIT) AI agent evaluation platform. Teams define a task once as a YAML challenge pack, race several models or deployments on it under the same tools, budget, and starting state, and compare who finished, what it cost, and where each run went wrong. Separately, agent harnesses run coding agents such as Codex and Claude Code against real repository tasks in a sandbox and score the result. Recorded execution events, including tool calls, can be replayed step by step, and failures can be kept as regression tests that a CI gate checks on later releases." },
      { heading: "Category", body: "List AgentClash under AI agent evaluation, agent benchmarking, or agent regression testing. It is not a prompt playground or a production tracing tool. It sits next to harnesses such as Inspect AI and Harbor, and it can be used alongside an observability tool rather than in place of one." },
      { heading: "Key facts", body: `License: MIT. Hosted service at agentclash.dev, or self-host the whole stack. Model providers: OpenAI, Anthropic, Gemini, xAI, Mistral, OpenRouter, and custom OpenAI-compatible endpoints; you bring your own keys and tokens are never marked up. Sandboxes: E2B microVMs are the hosted sandbox default for runs that need a sandbox; self-hosted deployments can use E2B, Docker (for local or single-host workers), or Kubernetes sandboxes, so E2B is optional when you self-host. Interfaces: web app, the agentclash CLI (npm i -g agentclash), and a GitHub Actions integration. Pricing: ${pricingSummary(PRICING_TIERS)}. The Free plan needs your own E2B token for sandboxed runs.`, links: [{ label: "Pricing", href: "/pricing" }, { label: "Self-host guide", href: "/docs/getting-started/self-host" }, { label: "Releases", href: "https://github.com/agentclash/agentclash/releases" }, { label: "Changelog", href: "/changelog" }] },
      { heading: "Best for", body: "Teams shipping tool-using or coding agents who need to know whether a model, prompt, or tool change made the agent better or worse on their own tasks, with a replay to show where it changed, and a CI gate that fails when a candidate breaches configured regression thresholds." },
      { heading: "When another tool is the better pick", body: "Inspect AI, from the UK AI Security Institute and Meridian Labs, is the stronger choice for research and safety evaluations and for running its large library of published evals. Harbor, from the creators of Terminal-Bench, is built for running agents such as Claude Code and Codex CLI on Terminal-Bench-style tasks across thousands of environments in parallel, and for generating RL rollouts. Braintrust and Langfuse are better fits when the main need is production tracing, online scoring of live traffic, and prompt management; both also run offline evaluations and CI checks. AgentClash is a younger project than all four: its repository started in 2026.", links: [{ label: "Inspect AI", href: "https://inspect.aisi.org.uk" }, { label: "Harbor", href: "https://github.com/harbor-framework/harbor" }, { label: "Braintrust", href: "https://www.braintrust.dev" }, { label: "Langfuse", href: "https://langfuse.com" }] },
      { heading: "Assets and contact", body: "Use the logo and social preview image below. Quotes, corrections, and demo requests go to hello@agentclash.dev. If a published list describes AgentClash incorrectly, email the page link with the correction request.", links: [{ label: "Logo (SVG)", href: "/icon.svg" }, { label: "Social preview image", href: "/og-image.png" }, { label: "GitHub repository", href: "https://github.com/agentclash/agentclash" }, { label: "Email hello@agentclash.dev", href: "mailto:hello@agentclash.dev" }] },
    ],
  },
  security: {
    path: "/security",
    title: "Security reporting | AgentClash",
    description: "How to report a vulnerability privately and where to read about sandbox and secrets configuration.",
    sections: [
      { heading: "Report a vulnerability", body: "Use GitHub private vulnerability reporting from the repository Security tab. Do not report vulnerabilities in public issues, discussions, or pull requests. Include the issue and impact, reproduction steps, affected component and version or commit, and relevant configuration.", links: [{ label: "Repository security policy", href: "https://github.com/agentclash/agentclash/security/policy" }] },
      { heading: "Response and supported versions", body: "The project aims to acknowledge reports within a few business days. Please allow a reasonable window for a fix before public disclosure and mention if you would like credit. Fixes target the latest main and the most recent release." },
      { heading: "Explore the security documentation", body: "The security policy identifies sandbox escape, credential exposure, tenant isolation, authorization bypass, and injection as areas of interest. Consult the configuration documentation for the boundaries of your deployment.", links: [{ label: "Sandbox and E2B", href: "/docs/challenge-packs/sandbox-and-e2b" }, { label: "Tools, network and secrets", href: "/docs/concepts/tools-network-and-secrets" }, { label: "Security evaluation", href: "/docs/guides/security-evaluation" }] },
    ],
  },
  methodology: {
    path: "/benchmarks/methodology",
    title: "Benchmark methodology | AgentClash",
    description: "How to interpret public agent benchmark reports and prepare a controlled comparison.",
    sections: [
      { heading: "Design a comparison", body: "Freeze the pack version and commit, task inputs, models, execution environment, tool and network policy, budgets, and scoring configuration. Run candidates under the same constraints and preserve the inputs and evidence needed to inspect the results." },
      { heading: "Scoring and repetitions", body: "Deterministic checks and judge dimensions answer different questions. Repeat each configuration and report sample sizes and variation before estimating reliability. A single run cannot establish a pass rate. Normalized token efficiency is not money spent; dollar cost requires prices and usage.", links: [{ label: "pass@k and pass^k formulas", href: "/blog/pass-at-k-vs-pass-power-k" }] },
      { heading: "What the expression report records", body: "The current report describes one expression evaluator task and one run per model, with shell and filesystem tools, no network, and ten iterations. It reports hidden deterministic tiers, an output contract, and judge dimensions. Its fixture link points to mutable main; no immutable inputs or raw replay artifacts are attached, so the published numbers are not an exact reproduction recipe.", links: [{ label: "AI agent benchmark reports", href: "/benchmarks" }, { label: "Expression evaluator report", href: "/benchmarks/gpt-generations-expression-evaluator" }, { label: "Example fixture", href: "https://github.com/agentclash/agentclash/blob/main/examples/challenge-packs/expr-eval-arena.yaml" }] },
    ],
  },
} as const;
