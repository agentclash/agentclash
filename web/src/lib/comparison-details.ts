// Sourced, dated comparison content for the competitors that get a full
// /compare page: what each tool is for, where each one is the better choice,
// and a criteria table with a source link for every competitor cell.
//
// Rules for editing this file:
// - Every competitor cell and every "where <competitor> is better" item must
//   link at least one public source that says what the cell says. If a fact
//   can't be sourced, leave it out.
// - AgentClash cells link the docs page, pricing page, or repository file that
//   backs them.
// - COMPARISON_LAST_CHECKED (UTC date) covers all five comparisons. Bump it
//   only after re-checking every competitor's facts, not just one.
// - comparison-details.test.ts enforces the source and wording rules.

export const COMPARISON_LAST_CHECKED = "2026-12-07";

const REPO = "https://github.com/agentclash/agentclash/blob/main";
const REPO_TREE = "https://github.com/agentclash/agentclash/tree/main";

export type SourceLink = { label: string; href: string };

export type ComparisonCell = {
  text: string;
  sources: SourceLink[];
};

export type CriterionKey =
  | "sandbox"
  | "concurrency"
  | "replay"
  | "ciGating"
  | "selfHost"
  | "license"
  | "price"
  | "tracing";

// Display order and labels for the criteria table. The first seven are the
// criteria buyers ask answer engines about; "tracing" covers the job the
// observability platforms are built for.
export const CRITERIA: ReadonlyArray<{ key: CriterionKey; label: string }> = [
  { key: "sandbox", label: "Sandbox type" },
  { key: "concurrency", label: "Several models on the same task" },
  { key: "replay", label: "Replay and trace view" },
  { key: "ciGating", label: "CI gating" },
  { key: "selfHost", label: "Self-host" },
  { key: "license", label: "License" },
  { key: "price", label: "Price" },
  { key: "tracing", label: "Production tracing and online evals" },
];

export type SourcedPoint = {
  text: string;
  sources: SourceLink[];
};

export type DetailedComparison = {
  // Must match a COMPETITORS name in comparison-data.ts.
  name: string;
  // Neutral category used in metadata and the page eyebrow.
  category: string;
  lastChecked?: string;
  intro?: { answer: string; competitor: string; agentclash: string };
  metaTitle: string;
  metaDescription: string;
  summary: {
    competitor: SourcedPoint;
    agentclash: SourcedPoint;
  };
  competitorBetter: SourcedPoint[];
  agentclashBetter: SourcedPoint[];
  criteria: Record<CriterionKey, ComparisonCell>;
  faq: Array<{ question: string; answer: string }>;
};

// ---------------------------------------------------------------------------
// AgentClash side. Shared by every detailed comparison so the claims stay
// identical across pages.
// ---------------------------------------------------------------------------

const AC_SOURCES = {
  selfHost: { label: "Self-host guide", href: "/docs/getting-started/self-host" },
  sandbox: { label: "Sandbox and E2B", href: "/docs/challenge-packs/sandbox-and-e2b" },
  pricing: { label: "Pricing", href: "/pricing" },
  runs: { label: "Runs and evals", href: "/docs/concepts/runs-and-evals" },
  fanout: {
    label: "bounded_fanout.go",
    href: `${REPO}/backend/internal/workflow/bounded_fanout.go`,
  },
  runWorkflow: {
    label: "run_workflow.go",
    href: `${REPO}/backend/internal/workflow/run_workflow.go`,
  },
  replay: { label: "Replay and scorecards", href: "/docs/concepts/replay-and-scorecards" },
  gates: {
    label: "Eval workflows and gates",
    href: "/docs/challenge-packs/eval-workflows-and-gates",
  },
  ciGuide: { label: "CI/CD agent gates", href: "/docs/guides/ci-cd-agent-gates" },
  helm: { label: "Helm chart", href: `${REPO_TREE}/deploy/helm/agentclash` },
  license: { label: "LICENSE", href: `${REPO}/LICENSE` },
  datasets: { label: "Datasets overview", href: "/docs/guides/datasets-overview" },
  multiTurn: { label: "Multi-turn packs", href: "/docs/challenge-packs/multi-turn" },
  regression: { label: "Regression suites", href: "/docs/guides/regression-suites" },
  providers: { label: "runtime/provider", href: `${REPO_TREE}/runtime/provider` },
  harnesses: { label: "Agent harnesses", href: "/docs/guides/agent-harnesses" },
  writePack: { label: "Write a challenge pack", href: "/docs/guides/write-a-challenge-pack" },
} satisfies Record<string, SourceLink>;

export const AGENTCLASH_CRITERIA: Record<CriterionKey, ComparisonCell> = {
  sandbox: {
    text: "One fresh sandbox per agent for tool-using packs (`prompt_eval` packs run without one). The hosted service uses E2B, which runs each agent in its own Firecracker microVM. Self-hosted workers can use Docker or Kubernetes instead, with no E2B account.",
    sources: [AC_SOURCES.sandbox, AC_SOURCES.selfHost],
  },
  concurrency: {
    text: "Yes. One run sends several agent deployments (different models or configurations) through the same challenge pack. The worker starts one workflow per agent, up to 8 at a time by default. Plans allow 4, 8 or 12 models per run.",
    sources: [AC_SOURCES.runs, AC_SOURCES.fanout, AC_SOURCES.pricing],
  },
  replay: {
    text: "Per-agent replay timeline and scorecard in the web app, and `agentclash replay get` in the CLI. Replay is kept for 7, 30 or 90 days depending on plan, and without a limit on Enterprise.",
    sources: [AC_SOURCES.replay, AC_SOURCES.pricing],
  },
  ciGating: {
    text: "Built in. `agentclash compare gate --baseline <run-id> --candidate <run-id>` exits 0 for pass, 1 for fail, 2 for warning, and 3 for insufficient evidence. `agentclash ci init .agentclash/ci.yaml` writes a sample manifest; fill in workspace IDs and use it in CI.",
    sources: [AC_SOURCES.gates, AC_SOURCES.ciGuide],
  },
  selfHost: {
    text: "Yes. The API server, worker and web app are all in the MIT repository. The Helm chart (Kubernetes) and the single-host Docker Compose setup deploy the API and workers; the Next.js web app is deployed separately.",
    sources: [AC_SOURCES.selfHost, AC_SOURCES.helm],
  },
  license: {
    text: "MIT for the whole repository.",
    sources: [AC_SOURCES.license],
  },
  price: {
    text: "Self-host: free. Hosted: Free $0 (25 eval runs a month, bring your own E2B token), Pro $49/month, Team $100/month, Enterprise custom. You bring your own LLM keys on every plan.",
    sources: [AC_SOURCES.pricing],
  },
  tracing: {
    text: "No live-traffic tracing. `agentclash dataset import-traces` imports traces from OpenTelemetry, Braintrust, LangSmith or Phoenix as dataset candidates.",
    sources: [AC_SOURCES.datasets],
  },
};

const AGENTCLASH_SUMMARY: SourcedPoint = {
  text: "AgentClash is an open-source (MIT) evaluation platform with a hosted web app and a Go CLI. You write a challenge pack in YAML, run several models or agent deployments on it in one run, each in its own sandbox, then read the replay and scorecards and gate pull requests on a comparison with a saved baseline.",
  sources: [AC_SOURCES.writePack, AC_SOURCES.runs, AC_SOURCES.gates],
};

const AC_POINTS = {
  ciGate: (competitorNote: string, sources: SourceLink[]): SourcedPoint => ({
    text: `Release gating is built in. \`agentclash compare gate --baseline <run-id> --candidate <run-id>\` exits 0 for pass, 1 for fail, 2 for warning, and 3 for insufficient evidence. \`agentclash ci init .agentclash/ci.yaml\` writes a sample manifest; fill in workspace IDs and use it in CI. ${competitorNote}`,
    sources: [AC_SOURCES.gates, AC_SOURCES.ciGuide, ...sources],
  }),
  multiTurn: {
    text: "Multi-turn packs give each case a user simulator with scripted, LLM-driven and human phases, and `agentclash run turn submit` lets a person take the human turns.",
    sources: [AC_SOURCES.multiTurn],
  } satisfies SourcedPoint,
  regressions: {
    text: "Failures can become regression cases: `agentclash run promote-failure` copies a failing challenge into a regression suite, and runs or CI manifests that reference the suite rerun it against later candidates.",
    sources: [AC_SOURCES.regression],
  } satisfies SourcedPoint,
  selfHostMit: (competitorNote: string, sources: SourceLink[]): SourcedPoint => ({
    text: `The whole repository is MIT-licensed, including the web app, and every part can run on your own infrastructure (Helm chart for the API and workers; the web app deploys separately). ${competitorNote}`,
    sources: [AC_SOURCES.license, AC_SOURCES.helm, ...sources],
  }),
  traceImport: (format: string): SourcedPoint => ({
    text: `It can sit next to ${format}: \`agentclash dataset import <dataset-id> <file> --format ${format.toLowerCase()}\` imports datasets and \`agentclash dataset import-traces <dataset-id> <file> --source ${format.toLowerCase()}\` imports traces as dataset candidates.`,
    sources: [AC_SOURCES.datasets],
  }),
};

// ---------------------------------------------------------------------------
// Competitor sources (all fetched on COMPARISON_LAST_CHECKED).
// ---------------------------------------------------------------------------

const HARBOR = {
  docs: { label: "Harbor docs", href: "https://docs.harborframework.com/" },
  repo: { label: "Harbor README", href: "https://github.com/harbor-framework/harbor" },
  sandboxes: {
    label: "Harbor sandboxes",
    href: "https://docs.harborframework.com/sandboxes/pre-integrated-sandboxes",
  },
  configs: { label: "Harbor job configs", href: "https://docs.harborframework.com/jobs/configs" },
  runJob: { label: "Run a job", href: "https://docs.harborframework.com/jobs/run-a-job" },
  replay: {
    label: "Harbor record and replay",
    href: "https://docs.harborframework.com/jobs/record-and-replay",
  },
  viewer: {
    label: "Harbor results viewer",
    href: "https://docs.harborframework.com/results/view-job-results",
  },
  docsIndex: { label: "Harbor docs index", href: "https://docs.harborframework.com/llms.txt" },
  pricing: { label: "Harbor Hub pricing", href: "https://hub.harborframework.com/pricing" },
  hosted: { label: "Hosted Harbor", href: "https://docs.harborframework.com/hosted-harbor" },
  plugins: {
    label: "Harbor plugins",
    href: "https://docs.harborframework.com/plugins/existing-plugins",
  },
  tasks: { label: "Harbor tasks", href: "https://docs.harborframework.com/tasks/overview" },
} satisfies Record<string, SourceLink>;

const INSPECT = {
  home: { label: "Inspect AI docs", href: "https://inspect.aisi.org.uk/" },
  repo: { label: "inspect_ai repository", href: "https://github.com/UKGovernmentBEIS/inspect_ai" },
  evals: { label: "inspect_evals repository", href: "https://github.com/UKGovernmentBEIS/inspect_evals" },
  sandboxing: { label: "Inspect sandboxing", href: "https://inspect.aisi.org.uk/sandboxing.html" },
  extensions: {
    label: "Inspect extensions",
    href: "https://inspect.aisi.org.uk/extensions/index.html",
  },
  evalSets: { label: "Inspect eval sets", href: "https://inspect.aisi.org.uk/eval-sets.html" },
  providers: { label: "Inspect model providers", href: "https://inspect.aisi.org.uk/providers.html" },
  agents: { label: "Inspect agents", href: "https://inspect.aisi.org.uk/agents.html" },
  logViewer: { label: "Inspect View", href: "https://inspect.aisi.org.uk/log-viewer.html" },
  tracing: { label: "Inspect tracing", href: "https://inspect.aisi.org.uk/tracing.html" },
} satisfies Record<string, SourceLink>;

const BRAINTRUST = {
  home: { label: "Braintrust docs", href: "https://docs.braintrust.dev/" },
  tracing: { label: "Braintrust tracing", href: "https://docs.braintrust.dev/tracing-quickstart" },
  online: {
    label: "Braintrust online scoring",
    href: "https://docs.braintrust.dev/online-scoring-quickstart",
  },
  datasets: { label: "Braintrust datasets", href: "https://docs.braintrust.dev/annotate/datasets" },
  playgrounds: {
    label: "Braintrust playgrounds",
    href: "https://docs.braintrust.dev/evaluate/playgrounds",
  },
  remote: {
    label: "Braintrust remote and sandbox evals",
    href: "https://docs.braintrust.dev/evaluate/remote-evals",
  },
  ci: { label: "Braintrust run in CI", href: "https://docs.braintrust.dev/evaluate/run-in-ci" },
  compare: {
    label: "Braintrust evaluation quickstart",
    href: "https://docs.braintrust.dev/evaluation-quickstart",
  },
  selfHost: {
    label: "Braintrust self-hosting",
    href: "https://docs.braintrust.dev/guides/self-hosting",
  },
  pricing: { label: "Braintrust pricing", href: "https://www.braintrust.dev/pricing" },
  harbor: {
    label: "Braintrust Harbor plugin post",
    href: "https://www.braintrust.dev/blog/harbor-agent-evals",
  },
  sdk: {
    label: "Braintrust JavaScript SDK",
    href: "https://github.com/braintrustdata/braintrust-sdk-javascript",
  },
  autoevals: { label: "autoevals", href: "https://github.com/braintrustdata/autoevals" },
} satisfies Record<string, SourceLink>;

const LANGSMITH = {
  home: { label: "LangSmith docs", href: "https://docs.langchain.com/langsmith/home" },
  evaluation: { label: "LangSmith evaluation", href: "https://www.langchain.com/langsmith/evaluation" },
  sandboxes: { label: "LangSmith Sandboxes", href: "https://docs.langchain.com/langsmith/sandboxes" },
  sandboxesGa: {
    label: "LangSmith Sandboxes GA post",
    href: "https://www.langchain.com/blog/langsmith-sandboxes-generally-available",
  },
  playground: {
    label: "LangSmith playground evaluation",
    href: "https://docs.langchain.com/langsmith/run-evaluation-from-prompt-playground",
  },
  compare: {
    label: "LangSmith experiment comparison",
    href: "https://docs.langchain.com/langsmith/compare-experiment-results",
  },
  pytest: { label: "LangSmith pytest", href: "https://docs.langchain.com/langsmith/pytest" },
  selfHost: {
    label: "LangSmith self-hosted",
    href: "https://docs.langchain.com/langsmith/self-hosted",
  },
  online: {
    label: "LangSmith online evaluations",
    href: "https://docs.langchain.com/langsmith/online-evaluations",
  },
  concepts: {
    label: "LangSmith evaluation concepts",
    href: "https://docs.langchain.com/langsmith/evaluation-concepts",
  },
  pricing: { label: "LangSmith pricing", href: "https://www.langchain.com/pricing" },
  sdk: { label: "langsmith-sdk repository", href: "https://github.com/langchain-ai/langsmith-sdk" },
} satisfies Record<string, SourceLink>;

const LANGFUSE = {
  docs: { label: "Langfuse docs", href: "https://langfuse.com/docs" },
  pricing: { label: "Langfuse pricing", href: "https://langfuse.com/pricing" },
  selfHost: { label: "Langfuse self-hosting", href: "https://langfuse.com/self-hosting" },
  observability: {
    label: "Langfuse observability",
    href: "https://langfuse.com/docs/observability/overview",
  },
  sdkExperiments: {
    label: "Langfuse experiments via SDK",
    href: "https://langfuse.com/docs/evaluation/experiments/experiments-via-sdk",
  },
  uiExperiments: {
    label: "Langfuse experiments via UI",
    href: "https://langfuse.com/docs/evaluation/experiments/experiments-via-ui",
  },
  ci: {
    label: "Langfuse experiments in CI/CD",
    href: "https://langfuse.com/docs/evaluation/experiments/experiments-ci-cd",
  },
  judge: {
    label: "Langfuse LLM-as-a-judge",
    href: "https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge",
  },
  codeEvaluators: {
    label: "Langfuse code evaluators post",
    href: "https://langfuse.com/blog/2026-06-22-code-evaluators-execution-model",
  },
  license: {
    label: "Langfuse LICENSE",
    href: "https://github.com/langfuse/langfuse/blob/main/LICENSE",
  },
} satisfies Record<string, SourceLink>;

const PROMPTFOO = {
  readme: { label: "Promptfoo README", href: "https://github.com/promptfoo/promptfoo#readme" },
  home: { label: "Promptfoo", href: "https://www.promptfoo.dev/" },
  pricing: { label: "Promptfoo pricing", href: "https://www.promptfoo.dev/pricing/" },
  agents: { label: "Evaluate coding agents", href: "https://www.promptfoo.dev/docs/guides/evaluate-coding-agents/" },
  ci: { label: "Promptfoo CI/CD", href: "https://www.promptfoo.dev/docs/integrations/ci-cd/" },
} satisfies Record<string, SourceLink>;

// ---------------------------------------------------------------------------
// Comparisons
// ---------------------------------------------------------------------------

export const DETAILED_COMPARISONS: DetailedComparison[] = [
  {
    name: "Promptfoo",
    lastChecked: "2026-12-14",
    category: "open-source LLM evaluation and security testing",
    intro: {
      answer: "Promptfoo is an MIT-licensed, config-first CLI and library for evaluating and red-teaming LLM apps and agents. AgentClash runs tool-using agents on the same task in isolated sandboxes, with trajectory scoring, replay and CI gates.",
      competitor: "you want YAML-configured evaluations across providers, red teaming, vulnerability scanning or CI checks on model outputs.",
      agentclash: "you need a fresh sandbox per tool-using agent, same-task comparisons, replay and a baseline-versus-candidate CI gate.",
    },
    metaTitle: "AgentClash vs Promptfoo: Agent Evals in Sandboxes vs Config-First LLM Testing",
    metaDescription: "Promptfoo is an open-source CLI for LLM evals and red teaming; AgentClash runs tool-using agents on the same task in sandboxes with replay and CI gates. Where each wins, with sources.",
    summary: {
      competitor: { text: "Promptfoo is a CLI and library for LLM evaluations and red teaming, including coding-agent evaluation and security testing. Its README says Promptfoo is now part of OpenAI and remains open source and MIT licensed.", sources: [PROMPTFOO.readme, PROMPTFOO.home, PROMPTFOO.agents] },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      { text: "Config-first evaluation and assertions across model providers, plus red teaming and vulnerability scanning. Red teaming probes an application for unsafe or vulnerable behavior.", sources: [PROMPTFOO.readme, PROMPTFOO.home] },
      { text: "Community is free, with LLM evaluation features, providers, local or self-hosted use and up to 10,000 red-team probes per month.", sources: [PROMPTFOO.pricing] },
      { text: "Coding-agent providers and trajectory assertions can check which tools were used and their sequence. A trajectory assertion checks actions taken during a run.", sources: [PROMPTFOO.agents] },
      { text: "CI integration supports failure on errors and threshold checks.", sources: [PROMPTFOO.ci] },
    ],
    agentclashBetter: [
      { text: "Tool-using packs run each agent in a fresh sandbox by default, using E2B on hosted runs or Docker or Kubernetes when self-hosted. One run compares several agents on the same task.", sources: [AC_SOURCES.sandbox, AC_SOURCES.runs] },
      { text: "The web app offers per-agent replay timelines and scorecards.", sources: [AC_SOURCES.replay] },
      AC_POINTS.ciGate("Promptfoo also supports CI failure and threshold checks.", [PROMPTFOO.ci]),
      AC_POINTS.multiTurn,
    ],
    criteria: {
      sandbox: { text: "Coding-agent workspaces are not sandboxes. The guide recommends container isolation for untrusted agents and describes sandbox options.", sources: [PROMPTFOO.agents] },
      concurrency: { text: "Config-based evaluations compare providers and test cases; the coding-agent guide covers agent providers and isolation setup.", sources: [PROMPTFOO.readme, PROMPTFOO.agents] },
      replay: { text: "Coding-agent evaluations can inspect outputs and tool-use trajectories.", sources: [PROMPTFOO.agents] },
      ciGating: { text: "CI integrations support error failure and threshold checks.", sources: [PROMPTFOO.ci] },
      selfHost: { text: "The Community tool can run locally or be self-hosted; on-premise plans are available.", sources: [PROMPTFOO.pricing] },
      license: { text: "Open source and MIT licensed; Promptfoo is now part of OpenAI, according to its README.", sources: [PROMPTFOO.readme] },
      price: { text: "Community is free; Enterprise and On-Premise pricing is custom.", sources: [PROMPTFOO.pricing] },
      tracing: { text: "Coding-agent evaluations support trajectory assertions, including tool use and sequence; Promptfoo also offers red teaming and security testing.", sources: [PROMPTFOO.agents, PROMPTFOO.home] },
    },
    faq: [
      { question: "Is AgentClash a Promptfoo alternative?", answer: "They overlap in evaluations and CI, but fit different jobs. Promptfoo emphasizes configurable LLM tests and security; AgentClash focuses on same-task sandboxed agent runs and release gates." },
      { question: "What is the difference between Promptfoo and AgentClash?", answer: "Promptfoo runs config-first evaluations and red teaming. AgentClash runs tool-using agents in isolated sandboxes, compares scorecards and provides replay and baseline gates." },
      { question: "Can I use Promptfoo and AgentClash together?", answer: "Yes. Use Promptfoo for prompt and security tests and AgentClash for sandboxed agent runs and release gates." },
      { question: "Is Promptfoo open source?", answer: "Yes. Its README says Promptfoo is now part of OpenAI and remains open source and MIT licensed." },
      { question: "Does Promptfoo evaluate agents?", answer: "Yes. Its coding-agent guide covers agent providers and tool-use trajectory assertions. Its workspaces are not sandboxes, and the guide recommends container isolation for untrusted agents." },
    ],
  },
  {
    name: "Harbor",
    category: "open-source agent evaluation harness",
    metaTitle: "AgentClash vs Harbor: Agent Benchmark Harness vs Release Gates",
    metaDescription:
      "A sourced comparison of AgentClash and Harbor, the Terminal-Bench harness: sandboxes, running several models on one task, replay, CI gating, self-host, license and price, with where each tool is the better choice.",
    summary: {
      competitor: {
        text: "Harbor is an open-source Python framework from the creators of Terminal-Bench for running agents, models and tasks in sandboxes, in parallel. Its README calls it the official harness for Terminal-Bench-2.0. Its docs list evaluating agents such as Claude Code, OpenHands and Codex CLI, building and sharing benchmarks, and generating rollouts for RL. Harbor Hub is the hosted version.",
        sources: [HARBOR.docs, HARBOR.repo, HARBOR.hosted],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Benchmark standing. Harbor is the official harness for Terminal-Bench-2.0 and comes from the Terminal-Bench creators, and `harbor datasets list` includes third-party benchmarks such as SWE-Bench and Aider Polyglot. AgentClash ships no built-in benchmark packs.",
        sources: [HARBOR.repo],
      },
      {
        text: "Sandbox choice. Docker is the default, with Podman, Apple Container, Singularity and sbx as other local runtimes, about 30 remote providers (including Daytona, E2B, Modal, Runloop and GKE) and custom sandboxes. AgentClash supports E2B, Docker and Kubernetes.",
        sources: [HARBOR.sandboxes],
      },
      {
        text: "Existing agents run as they are. Claude Code, OpenHands and Codex CLI are pre-integrated, along with agents from the Agent Client Protocol registry and custom agents. AgentClash runs Codex, Claude, Hermes and OpenClaw coding agents through agent harnesses, on E2B only.",
        sources: [HARBOR.repo, AC_SOURCES.harnesses],
      },
      {
        text: "RL and post-training. Generating rollouts is a listed use, and task verifiers write a numeric reward or a multi-dimensional reward file.",
        sources: [HARBOR.docs, HARBOR.tasks],
      },
      {
        text: "Task format. A task is a directory with an instruction, an environment (for example a Dockerfile), a reference solution and tests. Multi-step tasks and regrading without rerunning the agent are supported.",
        sources: [HARBOR.tasks],
      },
      {
        text: "Scale. The README example runs `--n-concurrent 100 --env daytona`, and Harbor Hub bills GPU compute per second.",
        sources: [HARBOR.repo, HARBOR.pricing],
      },
      {
        text: "File-level replay. With `--record`, `harbor view jobs` adds a Replay slider over workspace state and a Steps view that ties file diffs to trajectory steps. Trajectories use the open ATIF JSON format, and plugins export runs to OpenTelemetry, MLflow and LangSmith.",
        sources: [HARBOR.replay, HARBOR.plugins],
      },
      {
        text: "Community. The repository had about 7,800 GitHub stars when this page was checked, and Harbor is released under Apache-2.0.",
        sources: [HARBOR.repo],
      },
    ],
    agentclashBetter: [
      AC_POINTS.ciGate("Harbor's docs index has no CI or release-gate page.", [HARBOR.docsIndex]),
      {
        text: "Baseline and candidate comparison is a product flow: `agentclash baseline set`, then `agentclash compare latest`, or `agentclash compare runs --baseline <run> --candidate <run>` for any two runs. Harbor's results viewer moves between trials and jobs; its docs do not describe a side-by-side comparison view.",
        sources: [AC_SOURCES.gates, HARBOR.viewer],
      },
      {
        text: "Its own model-agnostic agent runtime. One provider router normalizes tool calls across OpenAI, Anthropic, Gemini, xAI, OpenRouter, Mistral and OpenAI-compatible endpoints, so comparing models does not depend on a separate agent harness per provider.",
        sources: [AC_SOURCES.providers],
      },
      {
        text: "The team web app is part of the open-source code: workspaces, auth, live run events and shared run history. In Harbor the open-source viewer runs locally, and shared jobs and leaderboards are part of the hosted Hub.",
        sources: [AC_SOURCES.selfHost, HARBOR.viewer, HARBOR.hosted],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
      {
        text: "Flat plan prices: Pro $49/month and Team $100/month, with hosted sandbox credit from Pro up. Harbor Hub Team is $200/month plus metered compute. The two plans meter different things, so compare them on your own volume.",
        sources: [AC_SOURCES.pricing, HARBOR.pricing],
      },
    ],
    criteria: {
      sandbox: {
        text: "Docker by default. Also Podman, Apple Container, Singularity and sbx locally, about 30 remote providers (Daytona, E2B, Modal, Runloop, GKE and others), and custom sandboxes.",
        sources: [HARBOR.sandboxes],
      },
      concurrency: {
        text: "Yes. A job lists several agents, each with its own model, on the same tasks, and `-n` sets concurrent trials. The docs do not describe a shared budget across agents.",
        sources: [HARBOR.configs, HARBOR.runJob],
      },
      replay: {
        text: "Local web viewer (`harbor view jobs`) with per-trial reward, cost, tokens and trajectory. `--record` adds a Replay slider and step-linked file diffs.",
        sources: [HARBOR.viewer, HARBOR.replay],
      },
      ciGating: {
        text: "Not documented. The docs index has no CI or release-gate page.",
        sources: [HARBOR.docsIndex],
      },
      selfHost: {
        text: "Yes. A Python package (`uv tool install harbor` or `pip install harbor`) that runs locally with Docker by default. `harbor serve` starts a local API server.",
        sources: [HARBOR.repo],
      },
      license: {
        text: "Apache-2.0.",
        sources: [HARBOR.repo],
      },
      price: {
        text: "Framework: free. Harbor Hub Developer: $0/month plus usage, with $50 monthly credits. Team: $200/month plus usage, with $100 monthly credits. Inference with your own keys is free.",
        sources: [HARBOR.pricing],
      },
      tracing: {
        text: "No. The official plugins export Harbor's own runs to LangSmith or OpenTelemetry; they do not trace production traffic.",
        sources: [HARBOR.plugins],
      },
    },
    faq: [
      {
        question: "Is AgentClash a Harbor alternative?",
        answer:
          "For some jobs. Both run agents on tasks in sandboxes and can compare models on the same tasks. Harbor is the stronger choice for public benchmarks such as Terminal-Bench, for a wide choice of sandbox providers, and for RL rollouts. AgentClash is built for gating your own releases: private challenge packs, baseline comparisons, and a CI exit code.",
      },
      {
        question: "Can I use Harbor and AgentClash together?",
        answer:
          "Yes, as separate tools. You could run benchmark sweeps or RL rollouts in Harbor and gate pull requests on your own packs in AgentClash. AgentClash does not import Harbor tasks or ATIF trajectories today.",
      },
      {
        question: "Which one is cheaper?",
        answer:
          "Both are free to self-host. Hosted, Harbor Hub has a $0 Developer plan and a $200/month Team plan, both plus metered compute. AgentClash has a $0 Free plan (bring your own E2B token), Pro at $49/month and Team at $100/month. The plans meter different things, so price them on your expected run volume.",
      },
    ],
  },
  {
    name: "Inspect AI",
    category: "open-source eval framework",
    metaTitle: "AgentClash vs Inspect AI: Eval Framework vs Eval Platform",
    metaDescription:
      "A sourced comparison of AgentClash and Inspect AI from the UK AI Security Institute: sandboxes, running several models on one task, log viewing, CI gating, self-host, license and price, with where each tool is the better choice.",
    summary: {
      competitor: {
        text: "Inspect AI is an open-source Python framework for frontier AI evaluations, developed by the UK AI Security Institute and Meridian Labs. You write a task as a dataset, a solver and a scorer. It covers coding, agentic tasks, reasoning, knowledge, behavior and multimodal evals, and the separate inspect_evals repository has over 200 ready-made evaluations.",
        sources: [INSPECT.home, INSPECT.repo, INSPECT.evals],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Provenance. Inspect is developed by the UK AI Security Institute with Meridian Labs.",
        sources: [INSPECT.home],
      },
      {
        text: "A large eval library. Over 200 pre-built evaluations run on any model. AgentClash ships no built-in packs; every team writes its own.",
        sources: [INSPECT.repo],
      },
      {
        text: "Sandbox choice. Docker and local are built in. External packages add Kubernetes, Daytona, Modal, Proxmox, Vagrant and OpenShell, and the extensions index lists third-party Firecracker microVM sandboxes. Each sample gets its own sandbox.",
        sources: [INSPECT.sandboxing, INSPECT.extensions],
      },
      {
        text: "Model coverage. Over 20 built-in providers, including local inference through vLLM, Ollama and SGLang, plus OpenAI-compatible endpoints, OpenRouter and LiteLLM.",
        sources: [INSPECT.providers],
      },
      {
        text: "Research flexibility. Solvers, scorers and tools are Python. There is a built-in ReAct agent, multi-agent handoffs, an Agent Bridge for the OpenAI Agents SDK, LangChain and Pydantic AI, and a Human Agent for human baselines.",
        sources: [INSPECT.agents],
      },
      {
        text: "Multi-model runs in `eval_set`: tasks run in parallel, work is balanced across models, and failed evals are retried automatically.",
        sources: [INSPECT.evalSets],
      },
      {
        text: "Log tooling. Inspect View follows transcripts live, `inspect view bundle` publishes logs as a static site, and add-ons such as Inspect Scout analyze transcripts.",
        sources: [INSPECT.logViewer, INSPECT.extensions],
      },
      {
        text: "No account or hosted dependency. It is an MIT-licensed Python package you install with pip and run on your own machine, with about 3,400 GitHub stars when this page was checked.",
        sources: [INSPECT.repo],
      },
    ],
    agentclashBetter: [
      {
        text: "A hosted option as well as self-host: a web app with workspaces, auth and shared run history, from a $0 Free plan. No hosted Inspect service was found, so teams run their own infrastructure and share log files.",
        sources: [AC_SOURCES.pricing, INSPECT.home],
      },
      AC_POINTS.ciGate("The Inspect eval-sets docs do not describe a baseline or regression gate.", [
        INSPECT.evalSets,
      ]),
      {
        text: "Evals are YAML challenge packs, so teams that don't write Python can author them.",
        sources: [AC_SOURCES.writePack],
      },
      AC_POINTS.multiTurn,
      {
        text: "Durable runs. Each agent in a run executes as its own Temporal child workflow, its steps run as Temporal activities with retry policies, and the worker runs separately from the API server.",
        sources: [AC_SOURCES.runWorkflow],
      },
      {
        text: "Replay and scorecards live in a shared workspace. Inspect View is a capable log viewer; the difference is that AgentClash hosts the replay for the team.",
        sources: [AC_SOURCES.replay, INSPECT.logViewer],
      },
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "Docker and local built in. External packages for Kubernetes, Daytona, Modal, Proxmox, Vagrant and OpenShell, plus third-party Firecracker microVM sandboxes. One sandbox per sample.",
        sources: [INSPECT.sandboxing, INSPECT.extensions],
      },
      concurrency: {
        text: "Yes. `eval_set` takes several models, runs tasks in parallel, balances active tasks across models and retries failed evals.",
        sources: [INSPECT.evalSets],
      },
      replay: {
        text: "Inspect View web log viewer: per-sample messages, tool calls, event transcript and scoring, with a live view and a static bundle export.",
        sources: [INSPECT.logViewer],
      },
      ciGating: {
        text: "No baseline or regression gate is documented on the eval-sets page.",
        sources: [INSPECT.evalSets],
      },
      selfHost: {
        text: "Yes, and it is the only mode: a pip-installed Python package that runs on your own machine or infrastructure.",
        sources: [INSPECT.repo],
      },
      license: {
        text: "MIT.",
        sources: [INSPECT.repo],
      },
      price: {
        text: "Free and open source. No paid tier or hosted offering was found; you pay for your own model and sandbox costs.",
        sources: [INSPECT.home],
      },
      tracing: {
        text: "No. Inspect's tracing diagnoses eval runs; it does not trace production traffic.",
        sources: [INSPECT.tracing],
      },
    },
    faq: [
      {
        question: "Is AgentClash an Inspect AI alternative?",
        answer:
          "For some teams. Both run tool-using agents in sandboxes and both can run several models on the same tasks. Inspect is the stronger choice for research-style evals written in Python, for its library of over 200 ready-made evals, and for sandbox choice. AgentClash is built for teams that want a hosted or self-hosted product with YAML packs, shared replay, and CI release gates.",
      },
      {
        question: "Can I use Inspect AI and AgentClash together?",
        answer:
          "Yes, as separate tools. You could keep Inspect for research and safety evals and use AgentClash to gate releases of your own agent. AgentClash does not import Inspect tasks or logs today.",
      },
      {
        question: "Do both support Firecracker microVMs?",
        answer:
          "Yes, in different ways. AgentClash's hosted service runs agents in E2B sandboxes, which are Firecracker microVMs; self-hosted AgentClash can use Docker or Kubernetes instead. Inspect lists third-party sandboxes that run samples in Firecracker microVMs, alongside its built-in Docker sandbox.",
      },
    ],
  },
  {
    name: "Braintrust",
    lastChecked: "2026-12-25",
    intro: { answer: "Braintrust is an observability and evals platform for production AI apps and agents. AgentClash runs tool-using agents on the same task in sandboxes before release and gates CI on regressions; the tools can run together.", competitor: "you need production tracing, online scoring, versioned datasets, a playground or eval feedback on pull requests.", agentclash: "you need several agents on the same task in isolated sandboxes, replay evidence, a built-in CI gate or full MIT self-hosting." },
    category: "AI observability and evals platform",
    metaTitle: "AgentClash vs Braintrust: Production Tracing vs Sandboxed Agent Runs",
    metaDescription:
      "Braintrust traces and scores production AI apps; AgentClash runs agents on the same task in sandboxes and gates CI on regressions. Where each wins, with sources and pricing.",
    summary: {
      competitor: {
        text: "Braintrust describes itself as an observability platform for AI agents, built on its Brainstore database. Its main areas are tracing, online scoring of production traffic, evals written in code, versioned datasets, a playground, and Loop, an AI assistant for datasets, scorers and monitoring.",
        sources: [BRAINTRUST.home],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Production tracing. Braintrust traces model calls, tool calls and intermediate outputs, with cost, tokens and latency per span, from SDKs for Python, TypeScript, Go, Java, Ruby and C#. AgentClash evaluates runs before release and does not trace live traffic.",
        sources: [BRAINTRUST.tracing],
      },
      {
        text: "Online scoring. Scorers, including LLM judges, run in the background on a sample of new production traces without adding latency to your app.",
        sources: [BRAINTRUST.online],
      },
      {
        text: "Datasets. Datasets are versioned, experiments can pin a version, and records can come from uploads, the SDK, production logs, user feedback, traces or Loop.",
        sources: [BRAINTRUST.datasets],
      },
      {
        text: "Playground. Several prompts, models or workflows run over one dataset in parallel, with a diff view across models.",
        sources: [BRAINTRUST.playgrounds],
      },
      {
        text: "Remote evals. Your agent code runs on your own infrastructure while Braintrust triggers runs and shows results, so you don't have to move the agent into a sandbox.",
        sources: [BRAINTRUST.remote],
      },
      {
        text: "Pull-request feedback. A ready-made GitHub Action posts eval results as a PR comment and can fail the step on score regressions with `fail_on_regression: true`. Experiment comparisons show improved and regressed cases with cost and latency changes.",
        sources: [BRAINTRUST.ci, BRAINTRUST.compare],
      },
      {
        text: "Harbor integration. A Braintrust plugin for Harbor stores Docker-sandboxed agent trajectories and verifier rewards as Braintrust experiments.",
        sources: [BRAINTRUST.harbor],
      },
      {
        text: "Free Starter plan with unlimited users, and the MIT-licensed autoevals scorer library, which works on its own.",
        sources: [BRAINTRUST.pricing, BRAINTRUST.autoevals],
      },
    ],
    agentclashBetter: [
      AC_POINTS.selfHostMit(
        "Braintrust self-hosting puts the data plane in your cloud while Braintrust keeps hosting the control plane (web UI, auth, metadata), and its pricing page lists self-hosting under Enterprise.",
        [BRAINTRUST.selfHost, BRAINTRUST.pricing],
      ),
      {
        text: "A sandbox per agent is the default way tool-using runs execute (E2B, Docker or Kubernetes). Braintrust's hosted sandbox evals on AWS Lambda or Modal are in public preview and need a Pro or Enterprise plan.",
        sources: [AC_SOURCES.sandbox, BRAINTRUST.remote],
      },
      {
        text: "Head-to-head agent runs. One run puts several agents on the same task in separate sandboxes. Braintrust's parallel model comparison happens in the playground, where workflows are limited to prompt chaining.",
        sources: [AC_SOURCES.runs, BRAINTRUST.playgrounds],
      },
      AC_POINTS.ciGate(
        "Braintrust's GitHub Action also gates on score regressions; the AgentClash verdict comes from sandboxed agent runs and separates a warning from missing evidence.",
        [BRAINTRUST.ci],
      ),
      AC_POINTS.multiTurn,
      {
        text: "Lower entry price for paid plans: Pro $49/month and Team $100/month, against Braintrust Pro at $249/month. AgentClash meters eval runs per workspace; Braintrust meters processed data, scores and credits. Compare plans on your own volume.",
        sources: [AC_SOURCES.pricing, BRAINTRUST.pricing],
      },
      AC_POINTS.traceImport("Braintrust"),
    ],
    criteria: {
      sandbox: {
        text: "Sandbox evals on AWS Lambda or Modal (public preview, Pro or Enterprise). Remote evals run on your own infrastructure. A Harbor plugin covers Docker-sandboxed agent evals.",
        sources: [BRAINTRUST.remote, BRAINTRUST.harbor],
      },
      concurrency: {
        text: "Partly. The playground runs several prompts, models or workflows over one dataset in parallel with a diff view; playground workflows are limited to prompt chaining.",
        sources: [BRAINTRUST.playgrounds],
      },
      replay: {
        text: "Trace view in Logs: expand any model or tool call to see its input, output and duration. Experiments compare against a baseline.",
        sources: [BRAINTRUST.tracing, BRAINTRUST.compare],
      },
      ciGating: {
        text: "GitHub Action posts results as a PR comment and fails the step on score regressions when `fail_on_regression: true` is set. In other CI systems, `bt eval` exits nonzero if an eval throws, and a custom reporter sets other rules.",
        sources: [BRAINTRUST.ci],
      },
      selfHost: {
        text: "Enterprise plan. The data plane (API, Postgres, Redis, object storage, Brainstore) runs in your cloud; Braintrust hosts the control plane (web UI, auth, metadata).",
        sources: [BRAINTRUST.selfHost, BRAINTRUST.pricing],
      },
      license: {
        text: "The SDKs are open source (JavaScript SDK: Apache-2.0; autoevals: MIT). No public repository for the server or web UI was found.",
        sources: [BRAINTRUST.sdk, BRAINTRUST.autoevals],
      },
      price: {
        text: "Starter $0/month (unlimited users). Pro $249/month. Enterprise custom. Usage beyond the included credits, data and scores is metered.",
        sources: [BRAINTRUST.pricing],
      },
      tracing: {
        text: "Yes. Production tracing across six SDKs and online scoring on sampled live traces.",
        sources: [BRAINTRUST.tracing, BRAINTRUST.online],
      },
    },
    faq: [
      {
        question: "Is AgentClash a Braintrust alternative?",
        answer:
          "Only in part. Braintrust's core is production tracing, online scoring, datasets and experiments, and AgentClash does none of the production side. AgentClash is the closer fit when you need to run several agents on the same task in sandboxes before release and fail a pull request on a regression.",
      },
      {
        question: "Can I use Braintrust and AgentClash together?",
        answer:
          "Yes. One split is Braintrust for tracing and online scoring in production and AgentClash for pre-release agent runs and CI gates. AgentClash can import Braintrust datasets with `agentclash dataset import <dataset-id> <file> --format braintrust` and Braintrust traces with `agentclash dataset import-traces <dataset-id> <file> --source braintrust`.",
      },
      {
        question: "Does Braintrust run agents in sandboxes?",
        answer:
          "It can. Braintrust has sandbox evals on AWS Lambda or Modal (public preview, Pro or Enterprise), remote evals that run your agent on your own infrastructure, and a Harbor plugin for Docker-sandboxed agent evals. In AgentClash a sandbox per agent is the default execution model.",
      },
      { question: "How much does each cost?", answer: "AgentClash Pro is $49/month and Team is $100/month; Braintrust Pro is $249/month. AgentClash meters eval runs per workspace, while Braintrust meters processed data, scores and credits. Compare costs at your own volume." },
      { question: "Which is open source?", answer: "The entire AgentClash repository is MIT licensed. Braintrust has open-source SDKs and an MIT-licensed autoevals library; its platform is commercial." },
    ],
  },
  {
    name: "LangSmith",
    lastChecked: "2026-12-14",
    intro: { answer: "LangSmith traces, monitors and evaluates LLM apps and agents, including online production evaluations. AgentClash runs several agents on the same task in sandboxes before release and gates CI on regressions; the tools can run together.", competitor: "you need production tracing, dashboards, alerts, online evals, human review or prompt tooling.", agentclash: "you need same-task runs in isolated sandboxes, replay evidence, a built-in CI gate or full MIT self-hosting." },
    category: "LLM observability and evals platform",
    metaTitle: "AgentClash vs LangSmith: Tracing and Evals vs Same-Task Agent Runs",
    metaDescription:
      "LangSmith traces, monitors and evaluates LLM apps in production; AgentClash runs several agents on the same task in sandboxes and gates CI on regressions. Where each wins, with sources.",
    summary: {
      competitor: {
        text: "LangSmith is LangChain's hosted platform for tracing, monitoring and evaluating LLM applications and agents. It covers observability (traces, dashboards, alerts), online evaluations, annotation queues, prompt engineering and deployment, and works with OpenAI, Anthropic, CrewAI, the Vercel AI SDK and Pydantic AI as well as LangChain.",
        sources: [LANGSMITH.home],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Production observability. Live traces, dashboards and alerts, plus online evaluations on production traces with sampling and filters on threads, traces or runs.",
        sources: [LANGSMITH.home, LANGSMITH.online],
      },
      {
        text: "Ecosystem. It is native to LangChain and LangGraph and documents integrations for OpenAI, Anthropic, CrewAI, the Vercel AI SDK and Pydantic AI.",
        sources: [LANGSMITH.home],
      },
      {
        text: "Human review. Annotation queues, including pairwise review, and feedback collection.",
        sources: [LANGSMITH.concepts],
      },
      {
        text: "Evaluator range. Code, LLM-as-judge, pairwise and human evaluators, and agent checks on trajectory, tool selection and argument formatting.",
        sources: [LANGSMITH.concepts],
      },
      {
        text: "Test-framework CI. pytest and Vitest/Jest integrations turn tests into dataset examples and experiments.",
        sources: [LANGSMITH.pytest],
      },
      {
        text: "Experiment comparison UI with a baseline experiment, red and green regression highlighting, and traces side by side.",
        sources: [LANGSMITH.compare],
      },
      {
        text: "Generally available sandboxes. LangSmith Sandboxes are hardware-virtualized microVMs on cloud, BYOC and self-hosted deployments.",
        sources: [LANGSMITH.sandboxes, LANGSMITH.sandboxesGa],
      },
      {
        text: "Free Developer plan with 5,000 base traces a month.",
        sources: [LANGSMITH.pricing],
      },
    ],
    agentclashBetter: [
      {
        text: "One run puts several models or agents on the same task. In LangSmith an experiment evaluates one application version on a dataset, and you compare experiments afterwards.",
        sources: [AC_SOURCES.runs, LANGSMITH.playground, LANGSMITH.compare],
      },
      {
        text: "The sandbox is part of every tool-using eval attempt. LangSmith Sandboxes are a separate agent runtime; the documented link to evaluation is a Harbor integration.",
        sources: [AC_SOURCES.sandbox, LANGSMITH.sandboxes],
      },
      AC_POINTS.selfHostMit(
        "LangSmith self-hosting is an add-on to the Enterprise plan and needs a license key.",
        [LANGSMITH.selfHost],
      ),
      AC_POINTS.ciGate(
        "LangSmith supports CI through test integrations and evaluation thresholds that can fail pipelines when scores drop.",
        [LANGSMITH.pytest, LANGSMITH.evaluation],
      ),
      AC_POINTS.multiTurn,
      {
        text: "Flat plan prices, no per-seat charge: Pro $49/month and Team $100/month, against LangSmith Plus at $39 per seat per month. Pro is cheaper for teams with more than one Plus seat; Team costs less than three Plus seats. AgentClash meters eval runs per workspace; LangSmith charges per seat and for traces beyond its allowance. Compare your own usage.",
        sources: [AC_SOURCES.pricing, LANGSMITH.pricing],
      },
      AC_POINTS.traceImport("LangSmith"),
    ],
    criteria: {
      sandbox: {
        text: "LangSmith Sandboxes: hardware-virtualized microVMs, generally available on cloud, BYOC and self-hosted. They are a separate agent runtime; the documented eval link is a Harbor integration.",
        sources: [LANGSMITH.sandboxes, LANGSMITH.sandboxesGa],
      },
      concurrency: {
        text: "No single head-to-head run is documented. An experiment evaluates one application version on a dataset; you compare experiments afterwards.",
        sources: [LANGSMITH.playground, LANGSMITH.compare],
      },
      replay: {
        text: "Trace views and an experiment comparison view with diffs and traces side by side.",
        sources: [LANGSMITH.compare],
      },
      ciGating: {
        text: "pytest and Vitest/Jest integrations; failing assertions fail the run, for example in CI.",
        sources: [LANGSMITH.pytest],
      },
      selfHost: {
        text: "Enterprise add-on that needs a license key. Installs on Kubernetes with Helm.",
        sources: [LANGSMITH.selfHost],
      },
      license: {
        text: "Commercial platform; self-hosting needs a license key. The original langsmith-sdk repository is MIT (now archived and split into Python and JavaScript repositories).",
        sources: [LANGSMITH.selfHost, LANGSMITH.sdk],
      },
      price: {
        text: "Developer $0/seat/month (1 seat, 5,000 base traces). Plus $39/seat/month (10,000 base traces, then pay as you go). Enterprise custom. Sandboxes and deployments are metered separately.",
        sources: [LANGSMITH.pricing],
      },
      tracing: {
        text: "Yes. Production tracing, dashboards, alerts and online evaluations with sampling and filters.",
        sources: [LANGSMITH.home, LANGSMITH.online],
      },
    },
    faq: [
      {
        question: "Is AgentClash a LangSmith alternative?",
        answer:
          "Only in part. LangSmith covers production tracing, online evaluations, human review and deployment, and AgentClash does none of the production side. AgentClash is the closer fit when you want one run that puts several agents on the same task in sandboxes and a CI exit code on regressions.",
      },
      {
        question: "Can I use LangSmith and AgentClash together?",
        answer:
          "Yes. One split is LangSmith for tracing and online evaluation and AgentClash for pre-release agent runs and CI gates. AgentClash imports LangSmith datasets with `agentclash dataset import <dataset-id> <file> --format langsmith` and LangSmith traces with `agentclash dataset import-traces <dataset-id> <file> --source langsmith`.",
      },
      {
        question: "Does LangSmith evaluate agent trajectories?",
        answer:
          "Yes. LangSmith's agent evaluation can check the trajectory, tool selection and argument formatting, and online evaluators can run on multi-turn threads.",
      },
      { question: "How much does each cost?", answer: "AgentClash Pro is $49/month and Team is $100/month with no per-seat charge. LangSmith Plus is $39 per seat per month, with usage charges beyond included traces. Pro costs less than two Plus seats; Team costs less than three." },
      { question: "Which is open source?", answer: "The entire AgentClash repository is MIT licensed and can be self-hosted. LangSmith is a commercial platform with an open-source SDK and Enterprise self-hosting options." },
    ],
  },
  {
    name: "Langfuse",
    category: "open-source LLM observability platform",
    metaTitle: "AgentClash vs Langfuse: Open-Source Observability vs Agent Release Gates",
    metaDescription:
      "A sourced comparison of AgentClash and Langfuse: sandboxes, running several models on one task, tracing, CI gating, self-host, license and price, with where each tool is the better choice.",
    summary: {
      competitor: {
        text: "Langfuse describes itself as an open-source AI engineering platform that helps teams debug, analyze and iterate on AI agent applications. It covers tracing and observability, prompt management, a playground, evaluation (LLM-as-a-judge, user feedback, annotation queues) and datasets with experiments, as Langfuse Cloud or self-hosted.",
        sources: [LANGFUSE.docs, LANGFUSE.selfHost],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Production observability. Traces record the prompt sent, the response, token usage, latency, tool executions and retrieval steps from your running app, with sessions, agent graphs, dashboards and alerts.",
        sources: [LANGFUSE.observability, LANGFUSE.docs],
      },
      {
        text: "Online evaluation. LLM-as-a-judge evaluators score live production traces selected by rules, and batch evaluation scores historical observations.",
        sources: [LANGFUSE.judge],
      },
      {
        text: "Prompt management. Versioned prompts with deployment labels, prompt metrics, and links from prompts to traces.",
        sources: [LANGFUSE.docs],
      },
      {
        text: "Free open-source self-hosting of the core product, with Docker Compose for testing and Kubernetes (Helm), AWS, Azure or GCP for production.",
        sources: [LANGFUSE.selfHost, LANGFUSE.pricing],
      },
      {
        text: "Experiments from the UI or the SDK on versioned datasets, with configurable concurrency and side-by-side comparison of experiment runs.",
        sources: [LANGFUSE.sdkExperiments, LANGFUSE.uiExperiments],
      },
      {
        text: "Community. The repository had more than 38,000 GitHub stars when this page was checked.",
        sources: [LANGFUSE.license],
      },
      {
        text: "Free Hobby cloud plan (50,000 units a month, 2 users) and a $29/month Core plan with unlimited users.",
        sources: [LANGFUSE.pricing],
      },
    ],
    agentclashBetter: [
      {
        text: "AgentClash runs the agent. Each agent attempt executes in its own sandbox (E2B, Docker or Kubernetes). Langfuse traces your application wherever it already runs and does not document a sandbox for running agents; its sandboxed runtime is for code evaluators that score traces.",
        sources: [AC_SOURCES.sandbox, LANGFUSE.observability, LANGFUSE.codeEvaluators],
      },
      {
        text: "One run puts several models or agents on the same task. In Langfuse each experiment runs one prompt or application version, and you compare experiments in the UI.",
        sources: [AC_SOURCES.runs, LANGFUSE.uiExperiments],
      },
      AC_POINTS.ciGate(
        "Langfuse's GitHub Action fails a workflow when your script raises `RegressionError`; you write the threshold logic, and the approved-baseline helper is example code.",
        [LANGFUSE.ci],
      ),
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
      {
        text: "The whole repository is MIT. Langfuse is MIT except code in its `ee/` directories, which uses a separate license, and some self-hosted add-on features need a license key.",
        sources: [AC_SOURCES.license, LANGFUSE.license, LANGFUSE.selfHost],
      },
    ],
    criteria: {
      sandbox: {
        text: "None documented for running agents; Langfuse traces your application wherever it runs. Code evaluators (scoring functions) run on AWS Lambda microVMs.",
        sources: [LANGFUSE.observability, LANGFUSE.codeEvaluators],
      },
      concurrency: {
        text: "Partly. Several experiments can run on the same dataset in parallel and be compared in the UI, and the SDK runner has a concurrency limit. Each experiment is one prompt or application version.",
        sources: [LANGFUSE.sdkExperiments, LANGFUSE.uiExperiments],
      },
      replay: {
        text: "Trace view with nested observations, timing, inputs, outputs and metadata, plus timelines and agent graphs.",
        sources: [LANGFUSE.observability, LANGFUSE.docs],
      },
      ciGating: {
        text: "GitHub Action (langfuse/experiment-action) fails the workflow when your script raises `RegressionError`; you write the threshold logic. Pytest and Vitest also work.",
        sources: [LANGFUSE.ci],
      },
      selfHost: {
        text: "Yes, free. Docker Compose for testing; Kubernetes (Helm), AWS, Azure or GCP for production. Needs Postgres, ClickHouse, Redis and S3-compatible storage. Some add-on features need a license key.",
        sources: [LANGFUSE.selfHost],
      },
      license: {
        text: "MIT, except code in `ee/` directories, which uses a separate license.",
        sources: [LANGFUSE.license],
      },
      price: {
        text: "Self-host: free. Cloud: Hobby free (50,000 units a month), Core $29/month, Pro $199/month, Enterprise $2,499/month. Paid plans include 100,000 units, then $8 per 100,000 units.",
        sources: [LANGFUSE.pricing],
      },
      tracing: {
        text: "Yes. Production tracing, dashboards and alerts, and LLM-as-a-judge evaluators on live traces.",
        sources: [LANGFUSE.docs, LANGFUSE.judge],
      },
    },
    faq: [
      {
        question: "Is AgentClash a Langfuse alternative?",
        answer:
          "Only in part. Langfuse is built for tracing, prompt management and evaluation of an application you already run, and AgentClash does none of the production side. AgentClash is the closer fit when you need to run several agents on the same task in sandboxes before release and fail a pull request on a regression.",
      },
      {
        question: "Can I use Langfuse and AgentClash together?",
        answer:
          "Yes, as separate tools: Langfuse for production tracing and prompt management, AgentClash for pre-release agent runs and CI gates. AgentClash has no Langfuse importer today; `agentclash dataset import-traces <dataset-id> <file> --source otel` accepts OpenTelemetry traces.",
      },
      {
        question: "Are both open source?",
        answer:
          "Yes. AgentClash is MIT for the whole repository. Langfuse is MIT except code in its `ee/` directories, and both can be self-hosted for free.",
      },
    ],
  },
];

export function getDetailedComparison(name: string): DetailedComparison | undefined {
  return DETAILED_COMPARISONS.find((comparison) => comparison.name === name);
}

// True for an absolute https URL with a dotted host that parses as written.
export function isExternalSource(href: string): boolean {
  if (!href.startsWith("https://") || /\s/.test(href)) return false;
  try {
    const url = new URL(href);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

// Absolute URL for a source link, so the markdown export and JSON-LD never
// emit a bare site-relative path.
export function absoluteSourceHref(href: string, origin: string): string {
  return href.startsWith("/") ? `${origin}${href}` : href;
}

// Escapes backslashes and pipes and folds newlines so a cell can't break
// a Markdown table row.
export function escapeTableCell(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\s*\n\s*/g, " ");
}

// Human-readable "last checked" label for pages and markdown exports.
export function lastCheckedLabel(date: string = COMPARISON_LAST_CHECKED): string {
  return `Last checked ${date} (UTC)`;
}
