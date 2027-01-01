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
// - Set lastChecked (UTC date) on a comparison after re-checking all of its
//   facts. COMPARISON_LAST_CHECKED covers the comparisons without their own
//   date, so bump it only after re-checking every one of those.
// - The hub fields feed the summary table on /compare. Keep them consistent
//   with the sourced criteria below them.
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

export type ComparisonTableRow = {
  label: string;
  agentclash: ComparisonCell;
  competitor: ComparisonCell;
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
  // Table rows shown above the shared criteria, for this comparison only.
  extraCriteria?: ComparisonTableRow[];
  // Optional "using both" section, followed by links to related pages.
  together?: { points: SourcedPoint[]; related: SourceLink[] };
  faq: Array<{ question: string; answer: string }>;
  // Short cells for the summary table on the /compare hub.
  hub: { license: string; selfHost: string; ciGate: string; pickIf: string };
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
  evalSpec: {
    label: "Evaluation spec reference",
    href: "/docs/challenge-packs/evaluation-spec-reference",
  },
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
    text: "Self-host: free. Hosted: Free $0 (25 eval runs a month, bring your own E2B token), Pro $49/month ($39/month billed annually), Team $100/month ($80/month billed annually), Enterprise custom. You bring your own LLM keys on every plan.",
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
// Competitor sources.
// ---------------------------------------------------------------------------

export const HARBOR = {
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
  license: { label: "Harbor LICENSE", href: "https://github.com/harbor-framework/harbor/blob/main/LICENSE" },
} satisfies Record<string, SourceLink>;

export const INSPECT = {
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
  license: { label: "Inspect AI LICENSE", href: "https://github.com/UKGovernmentBEIS/inspect_ai/blob/main/LICENSE" },
  docsIndex: { label: "Inspect docs index", href: "https://inspect.aisi.org.uk/llms.txt" },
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
  repo: { label: "Langfuse repository", href: "https://github.com/langfuse/langfuse" },
  pricing: { label: "Langfuse pricing", href: "https://langfuse.com/pricing" },
  selfHostPricing: {
    label: "Langfuse self-hosted pricing",
    href: "https://langfuse.com/pricing-self-host",
  },
  selfHost: { label: "Langfuse self-hosting", href: "https://langfuse.com/self-hosting" },
  observability: {
    label: "Langfuse observability",
    href: "https://langfuse.com/docs/observability/overview",
  },
  prompts: {
    label: "Langfuse prompt management",
    href: "https://langfuse.com/docs/prompt-management/overview",
  },
  gateway: { label: "Langfuse AI Gateway", href: "https://langfuse.com/docs/gateway/overview" },
  otel: {
    label: "Langfuse OpenTelemetry",
    href: "https://langfuse.com/integrations/native/opentelemetry",
  },
  exportUi: {
    label: "Langfuse export from UI",
    href: "https://langfuse.com/docs/api-and-data-platform/features/export-from-ui",
  },
  compareExperiments: {
    label: "Langfuse compare experiments",
    href: "https://langfuse.com/docs/evaluation/experiments/compare-experiments",
  },
  agentEvaluation: {
    label: "Langfuse agent evaluation guide",
    href: "https://langfuse.com/resources/engineering/ai-agent-evaluation",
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

export const PROMPTFOO = {
  readme: { label: "Promptfoo README", href: "https://github.com/promptfoo/promptfoo#readme" },
  home: { label: "Promptfoo", href: "https://www.promptfoo.dev/" },
  pricing: { label: "Promptfoo pricing", href: "https://www.promptfoo.dev/pricing/" },
  agents: { label: "Evaluate coding agents", href: "https://www.promptfoo.dev/docs/guides/evaluate-coding-agents/" },
  ci: { label: "Promptfoo CI/CD", href: "https://www.promptfoo.dev/docs/integrations/ci-cd/" },
  cli: { label: "Promptfoo command line", href: "https://www.promptfoo.dev/docs/usage/command-line/" },
  tracing: { label: "Promptfoo tracing", href: "https://www.promptfoo.dev/docs/tracing/" },
  webUi: { label: "Promptfoo web viewer", href: "https://www.promptfoo.dev/docs/usage/web-ui/" },
  selfHost: { label: "Promptfoo self-hosting", href: "https://www.promptfoo.dev/docs/usage/self-hosting/" },
} satisfies Record<string, SourceLink>;

const MLFLOW = {
  repo: { label: "MLflow repository", href: "https://github.com/mlflow/mlflow" },
  docs: { label: "MLflow GenAI docs", href: "https://mlflow.org/docs/latest/genai/" },
  tracing: { label: "MLflow Tracing", href: "https://mlflow.org/docs/latest/genai/tracing/" },
  agents: {
    label: "MLflow agent evaluation",
    href: "https://mlflow.org/docs/latest/genai/eval-monitor/running-evaluation/agents/",
  },
  multiTurn: {
    label: "MLflow conversation evaluation",
    href: "https://mlflow.org/docs/latest/genai/eval-monitor/running-evaluation/multi-turn/",
  },
  regression: {
    label: "MLflow regression testing",
    href: "https://mlflow.org/docs/latest/genai/eval-monitor/regression-testing/",
  },
  compare: {
    label: "MLflow run comparison",
    href: "https://mlflow.org/docs/latest/genai/eval-monitor/comparing-evaluation-runs/",
  },
  automatic: {
    label: "MLflow automatic evaluation",
    href: "https://mlflow.org/docs/latest/genai/eval-monitor/automatic-evaluations/",
  },
  scorers: {
    label: "MLflow third-party scorers",
    href: "https://mlflow.org/docs/latest/genai/eval-monitor/scorers/third-party/",
  },
  jobContainers: {
    label: "MLflow job containers",
    href: "https://mlflow.org/docs/latest/self-hosting/job-containers/",
  },
  selfHost: { label: "MLflow self-hosting", href: "https://mlflow.org/docs/latest/self-hosting/" },
} satisfies Record<string, SourceLink>;

const OPENAI_EVALS = {
  repo: { label: "openai/evals README", href: "https://github.com/openai/evals#readme" },
  license: {
    label: "openai/evals LICENSE",
    href: "https://github.com/openai/evals/blob/main/LICENSE.md",
  },
  run: {
    label: "How to run evals",
    href: "https://github.com/openai/evals/blob/main/docs/run-evals.md",
  },
  completion: {
    label: "Completion functions",
    href: "https://github.com/openai/evals/blob/main/docs/completion-fns.md",
  },
  solvers: {
    label: "Solvers (beta)",
    href: "https://github.com/openai/evals/blob/main/evals/solvers/README.md",
  },
  webTasks: {
    label: "multistep_web_tasks README",
    href: "https://github.com/openai/evals/blob/main/evals/elsuite/multistep_web_tasks/README.md",
  },
  commits: { label: "openai/evals commits", href: "https://github.com/openai/evals/commits/main/" },
  migrate: {
    label: "OpenAI migration guide",
    href: "https://developers.openai.com/api/docs/guides/evals",
  },
  deprecations: {
    label: "OpenAI deprecations",
    href: "https://developers.openai.com/api/docs/deprecations",
  },
} satisfies Record<string, SourceLink>;

const PATRONUS = {
  home: { label: "Patronus AI", href: "https://www.patronus.ai/" },
  docs: { label: "Patronus AI docs notice", href: "https://docs.patronus.ai/docs" },
  percival: {
    label: "Percival retirement notice",
    href: "https://docs.patronus.ai/docs/percival/percival-chat",
  },
  trail: { label: "TRAIL paper page", href: "https://www.patronus.ai/research/trail" },
  trailRepo: {
    label: "trail-benchmark repository",
    href: "https://github.com/patronus-ai/trail-benchmark",
  },
  contact: { label: "Patronus AI contact", href: "https://www.patronus.ai/contact" },
} satisfies Record<string, SourceLink>;

const RAGAS = {
  repo: { label: "Ragas README", href: "https://github.com/vibrantlabsai/ragas#readme" },
  metrics: {
    label: "Ragas metrics",
    href: "https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/",
  },
  agents: {
    label: "Ragas agent metrics",
    href: "https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/agents/",
  },
  experiments: {
    label: "Ragas experiments",
    href: "https://docs.ragas.io/en/stable/concepts/experimentation/",
  },
  benchmark: {
    label: "Ragas model benchmark guide",
    href: "https://docs.ragas.io/en/stable/howtos/applications/benchmark_llm/",
  },
  multiTurn: {
    label: "Ragas multi-turn guide",
    href: "https://docs.ragas.io/en/stable/howtos/applications/evaluating_multi_turn_conversations/",
  },
  ci: {
    label: "Ragas in CI",
    href: "https://docs.ragas.io/en/stable/howtos/applications/add_to_ci/",
  },
  observability: {
    label: "Ragas observability guide",
    href: "https://docs.ragas.io/en/stable/howtos/observability/",
  },
} satisfies Record<string, SourceLink>;

const MAXIM = {
  overview: {
    label: "Maxim platform overview",
    href: "https://www.getmaxim.ai/docs/introduction/overview",
  },
  pricing: { label: "Maxim evals pricing", href: "https://www.getmaxim.ai/evals/pricing" },
  simulation: {
    label: "Maxim simulation",
    href: "https://www.getmaxim.ai/docs/simulations/text-simulation/overview",
  },
  endpoint: {
    label: "Maxim HTTP endpoint evals",
    href: "https://www.getmaxim.ai/docs/offline-evals/via-ui/agents-via-http-endpoint/quickstart",
  },
  compare: {
    label: "Maxim comparison dashboard",
    href: "https://www.getmaxim.ai/docs/dashboards/test-runs-comparison-dashboard",
  },
  ci: {
    label: "Maxim agent CI/CD",
    href: "https://www.getmaxim.ai/docs/offline-evals/via-sdk/agent-http/ci-cd-integration",
  },
  online: {
    label: "Maxim online evaluation",
    href: "https://www.getmaxim.ai/docs/online-evals/overview",
  },
  tracing: { label: "Maxim tracing", href: "https://www.getmaxim.ai/docs/tracing/overview" },
  selfHost: {
    label: "Maxim self-hosting",
    href: "https://www.getmaxim.ai/docs/self-hosting/overview",
  },
  sdk: { label: "maxim-py repository", href: "https://github.com/maximhq/maxim-py" },
  bifrost: { label: "Bifrost repository", href: "https://github.com/maximhq/bifrost" },
} satisfies Record<string, SourceLink>;

const PHOENIX = {
  docs: { label: "Phoenix docs", href: "https://arize.com/docs/phoenix" },
  license: {
    label: "Phoenix LICENSE",
    href: "https://github.com/Arize-ai/phoenix/blob/main/LICENSE",
  },
  selfHost: {
    label: "Phoenix self-hosting",
    href: "https://arize.com/docs/phoenix/self-hosting",
  },
  pytest: {
    label: "Phoenix pytest plugin",
    href: "https://arize.com/docs/phoenix/evaluation/integrations/pytest",
  },
  harbor: {
    label: "Phoenix Harbor plugin",
    href: "https://arize.com/docs/phoenix/integrations/evaluation-integrations/harbor",
  },
  harborCi: {
    label: "Phoenix Harbor in CI",
    href: "https://arize.com/docs/phoenix/evaluation/integrations/harbor-ci",
  },
  evaluators: {
    label: "Phoenix server evaluators",
    href: "https://arize.com/docs/phoenix/evaluation/server-evals/overview",
  },
  pricing: { label: "Arize AX pricing", href: "https://arize.com/pricing/" },
} satisfies Record<string, SourceLink>;

const DEEPEVAL = {
  repo: { label: "DeepEval README", href: "https://github.com/confident-ai/deepeval#readme" },
  license: {
    label: "DeepEval LICENSE",
    href: "https://github.com/confident-ai/deepeval/blob/main/LICENSE.md",
  },
  ci: {
    label: "DeepEval in CI/CD",
    href: "https://deepeval.com/docs/evaluation-unit-testing-in-ci-cd",
  },
  agents: {
    label: "DeepEval agent evaluation",
    href: "https://deepeval.com/guides/guides-ai-agent-evaluation",
  },
  arena: { label: "DeepEval Arena G-Eval", href: "https://deepeval.com/docs/metrics-arena-g-eval" },
  tracing: { label: "DeepEval tracing", href: "https://deepeval.com/docs/evaluation-llm-tracing" },
  local: {
    label: "DeepEval local storage",
    href: "https://deepeval.com/docs/evaluation-local-backend-storage",
  },
  flags: {
    label: "DeepEval configs",
    href: "https://deepeval.com/docs/evaluation-flags-and-configs",
  },
} satisfies Record<string, SourceLink>;

const GALILEO = {
  rename: { label: "Galileo docs notice", href: "https://docs.galileo.ai/what-is-galileo" },
  home: {
    label: "Splunk Agent Observability docs",
    href: "https://agent-observability-docs.splunk.com/what-is-splunk-agent-observability",
  },
  evaluators: {
    label: "Splunk agentic evaluators",
    href: "https://agent-observability-docs.splunk.com/concepts/evaluators/agentic/agentic-overview",
  },
  control: {
    label: "Splunk Agent Control",
    href: "https://agent-observability-docs.splunk.com/concepts/agent-control/overview",
  },
  experiments: {
    label: "Splunk experiments in code",
    href: "https://agent-observability-docs.splunk.com/sdk-api/experiments/running-experiments",
  },
  unitTests: {
    label: "Splunk experiments in unit tests",
    href: "https://agent-observability-docs.splunk.com/sdk-api/experiments/running-experiments-in-unit-tests",
  },
  compare: {
    label: "Splunk experiment comparison",
    href: "https://agent-observability-docs.splunk.com/concepts/experiments/compare",
  },
  sessions: {
    label: "Splunk sessions",
    href: "https://agent-observability-docs.splunk.com/concepts/logging/sessions/sessions-overview",
  },
  billing: {
    label: "Splunk billing and usage",
    href: "https://agent-observability-docs.splunk.com/saas/billing-and-usage",
  },
  pricing: { label: "Splunk pricing", href: "https://www.splunk.com/en_us/products/pricing.html" },
  sdk: { label: "splunk-ao-python repository", href: "https://github.com/splunk/splunk-ao-python" },
} satisfies Record<string, SourceLink>;

const CONFIDENT = {
  docs: { label: "Confident AI docs", href: "https://www.confident-ai.com/docs" },
  pricing: { label: "Confident AI pricing", href: "https://www.confident-ai.com/pricing" },
  arena: {
    label: "Confident AI Arena",
    href: "https://www.confident-ai.com/docs/llm-evaluation/no-code-evals/arena",
  },
  ci: {
    label: "Confident AI unit testing in CI/CD",
    href: "https://www.confident-ai.com/docs/llm-evaluation/unit-testing-cicd",
  },
  gate: {
    label: "Confident AI deployment gate",
    href: "https://www.confident-ai.com/docs/ai-governance/policies/gate-deployments-in-ci-cd",
  },
  tracing: {
    label: "Confident AI tracing",
    href: "https://www.confident-ai.com/docs/llm-tracing/introduction",
  },
  online: {
    label: "Confident AI online evals",
    href: "https://www.confident-ai.com/docs/llm-tracing/online-evals",
  },
  selfHost: {
    label: "Confident AI self-hosting",
    href: "https://www.confident-ai.com/docs/self-hosting",
  },
  traceSdk: {
    label: "confident-trace repository",
    href: "https://github.com/confident-ai/confident-trace",
  },
} satisfies Record<string, SourceLink>;

// ---------------------------------------------------------------------------
// Comparisons
// ---------------------------------------------------------------------------

export const DETAILED_COMPARISONS: DetailedComparison[] = [
  {
    name: "Promptfoo",
    hub: {
      license: "MIT",
      selfHost: "Yes, free",
      ciGate: "CLI fails on errors or a pass-rate threshold",
      pickIf: "You want YAML tests across providers, plus red teaming.",
    },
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
    hub: {
      license: "Apache-2.0",
      selfHost: "Runs locally, free",
      ciGate: "None documented",
      pickIf: "You run Terminal-Bench, need many sandbox providers, or generate RL rollouts.",
    },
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
    hub: {
      license: "MIT",
      selfHost: "Runs locally, free",
      ciGate: "None documented",
      pickIf: "You write research evals in Python and want over 200 ready-made ones.",
    },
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
    hub: {
      license: "Commercial, open-source SDKs",
      selfHost: "Enterprise, data plane only",
      ciGate: "GitHub Action can fail on score regressions",
      pickIf: "You need production tracing, online scoring and versioned datasets in one hosted product.",
    },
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
    hub: {
      license: "Commercial",
      selfHost: "Enterprise add-on",
      ciGate: "pytest or Vitest/Jest assertions",
      pickIf: "You build on LangChain or LangGraph and need tracing, online evals and human review.",
    },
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
    hub: {
      license: "MIT, except ee/ directories",
      selfHost: "Yes, free",
      ciGate: "GitHub Action, you write the threshold",
      pickIf: "You want open-source tracing and prompt management on your own servers.",
    },
    lastChecked: "2026-12-25",
    intro: {
      answer: "Langfuse is an open-source AI engineering platform for tracing, evals and prompt management. AgentClash runs tool-using agents on the same task in isolated sandboxes, scores their trajectories and gates CI on regressions.",
      competitor: "you need production tracing and observability of live traffic, prompt management, or evals on logged traces.",
      agentclash: "you need several agents or models run head-to-head on the same task in fresh sandboxes, a replay of each run, and a baseline-versus-candidate CI gate.",
    },
    category: "open-source LLM observability platform",
    metaTitle: "AgentClash vs Langfuse: Head-to-Head Agent Runs vs LLM Tracing",
    metaDescription:
      "Langfuse focuses on tracing and evals for LLM apps; AgentClash runs agents head-to-head in sandboxes with replay and CI gates. Where each fits, with sources.",
    summary: {
      competitor: {
        text: "Langfuse describes itself as an open-source AI engineering platform that helps teams debug, analyze and iterate on AI agent applications. It covers tracing and observability, prompt management, a playground, evaluation (LLM-as-a-judge, code evaluators, annotation queues), datasets with experiments, and an AI gateway, as Langfuse Cloud or self-hosted.",
        sources: [LANGFUSE.docs, LANGFUSE.pricing, LANGFUSE.selfHost],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Production tracing. Langfuse records LLM calls, tool executions and retrieval steps from your running app, with timing, inputs, outputs, token usage and cost, plus sessions, agent graphs, dashboards and alerts. AgentClash evaluates runs before release and does not trace live traffic.",
        sources: [LANGFUSE.observability, LANGFUSE.docs],
      },
      {
        text: "Online evaluation. LLM-as-a-judge evaluators score live observations or whole traces selected by rules with sampling, and batch evaluation scores historical observations.",
        sources: [LANGFUSE.judge],
      },
      {
        text: "Prompt management. Prompts are versioned, deployed with labels, cached by the SDKs and linked to traces, so you can compare performance by prompt version.",
        sources: [LANGFUSE.prompts],
      },
      {
        text: "AI gateway. One endpoint for model calls, with gateway keys, approved models and spend per user, and every call recorded in Langfuse.",
        sources: [LANGFUSE.gateway, LANGFUSE.docs],
      },
      {
        text: "Experiments on an app you already have. The SDK runs your own code over a dataset with configurable concurrency, the UI runs prompt and model tests without code, and runs can be compared side by side against a baseline.",
        sources: [LANGFUSE.sdkExperiments, LANGFUSE.uiExperiments, LANGFUSE.compareExperiments],
      },
      {
        text: "Integrations. Traces arrive through Python and JavaScript SDKs, more than 100 library and framework integrations, or OpenTelemetry.",
        sources: [LANGFUSE.docs, LANGFUSE.otel],
      },
      {
        text: "Community. The repository had about 39,000 GitHub stars when this page was checked.",
        sources: [LANGFUSE.repo],
      },
      {
        text: "Low entry price for tracing: a free Hobby cloud plan (50,000 units a month, 2 users), a $29/month Core plan with unlimited users, and free self-hosting of the core features.",
        sources: [LANGFUSE.pricing, LANGFUSE.selfHostPricing],
      },
    ],
    agentclashBetter: [
      {
        text: "AgentClash runs the agent. In tool-using packs each agent gets its own fresh sandbox (E2B, Docker or Kubernetes). Langfuse SDK experiments call your application code in your own process, and the Langfuse docs we checked do not describe a sandbox per agent under test.",
        sources: [AC_SOURCES.sandbox, LANGFUSE.sdkExperiments],
      },
      {
        text: "One run puts several models or agents on the same task. In Langfuse you run an experiment per prompt, model or application version, in parallel if you like, and then compare the experiments.",
        sources: [AC_SOURCES.runs, LANGFUSE.uiExperiments, LANGFUSE.sdkExperiments],
      },
      AC_POINTS.ciGate(
        "Langfuse can also block a release: its GitHub Action fails the job when your script raises `RegressionError`. You write the threshold or baseline check, and the docs include example code for both.",
        [LANGFUSE.ci],
      ),
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
      {
        text: "The whole repository is MIT. Langfuse is MIT except code in its `ee/` directories, which uses a separate license, and features such as audit logs and data retention policies need a license key when self-hosted.",
        sources: [AC_SOURCES.license, LANGFUSE.license, LANGFUSE.selfHostPricing],
      },
    ],
    extraCriteria: [
      {
        label: "Focus",
        agentclash: {
          text: "Pre-release agent evaluation: several agents on the same task, replay, scorecards and release gates.",
          sources: [AC_SOURCES.runs, AC_SOURCES.gates],
        },
        competitor: {
          text: "Tracing, evaluating and improving an AI application you already run, with prompt management.",
          sources: [LANGFUSE.docs],
        },
      },
      {
        label: "Trajectory scoring",
        agentclash: {
          text: "Declared in the challenge pack. Tool-call assertions check which tools ran, how often, with which arguments and in what order; behavioral signals cover recovery, exploration efficiency, error cascades and scope.",
          sources: [AC_SOURCES.evalSpec],
        },
        competitor: {
          text: "Through evaluators you set up. Code evaluators can check tool calls, arguments and step budgets, LLM judges can read a whole trace, and scores can run on experiments or live traces.",
          sources: [LANGFUSE.agentEvaluation, LANGFUSE.judge],
        },
      },
    ],
    criteria: {
      sandbox: {
        text: "No sandbox per agent under test is described in the docs we checked; SDK experiments run your application code in your own process. Code evaluators, which are scoring functions, run on AWS Lambda microVMs in Langfuse Cloud.",
        sources: [LANGFUSE.sdkExperiments, LANGFUSE.codeEvaluators],
      },
      concurrency: {
        text: "By comparing experiments. Each experiment covers one prompt, model or application version; several can run on the same dataset in parallel and be compared side by side.",
        sources: [LANGFUSE.sdkExperiments, LANGFUSE.uiExperiments, LANGFUSE.compareExperiments],
      },
      replay: {
        text: "Trace view with nested observations, timing, inputs, outputs and metadata, plus a timeline and agent graphs.",
        sources: [LANGFUSE.observability, LANGFUSE.docs],
      },
      ciGating: {
        text: "Yes. The GitHub Action (langfuse/experiment-action) comments results on the pull request and fails the job when your script raises `RegressionError`; you write the threshold or approved-baseline check. Pytest and Vitest also work.",
        sources: [LANGFUSE.ci],
      },
      selfHost: {
        text: "Yes, free for the core features. Docker Compose for local use and small single-VM deployments; Kubernetes (Helm), AWS, Azure or GCP for production. Needs Postgres, ClickHouse, Redis or Valkey, and S3-compatible storage. Some add-on features need a license key.",
        sources: [LANGFUSE.selfHost, LANGFUSE.selfHostPricing],
      },
      license: {
        text: "MIT, except code in `ee/` directories, which uses a separate license.",
        sources: [LANGFUSE.license],
      },
      price: {
        text: "Self-host: open-source edition free, Enterprise custom. Cloud: Hobby free (50,000 units a month, 2 users), Core $29/month, Pro $199/month, Enterprise $2,499/month. Paid plans include 100,000 units, then $8 per 100,000 units, lower with volume.",
        sources: [LANGFUSE.pricing, LANGFUSE.selfHostPricing],
      },
      tracing: {
        text: "Yes. Production tracing, dashboards and alerts, with LLM-as-a-judge evaluators on live observations and traces.",
        sources: [LANGFUSE.docs, LANGFUSE.judge],
      },
    },
    together: {
      points: [
        {
          text: "The two cover different stages: trace and score live traffic in Langfuse, and run candidate agents head-to-head in AgentClash before a release, with `agentclash compare gate` deciding whether CI passes.",
          sources: [LANGFUSE.observability, AC_SOURCES.gates],
        },
        {
          text: "Production cases can move from one to the other by file. Langfuse exports most tables as CSV or JSON, and `agentclash dataset import <dataset-id> <file> --format csv` accepts a column mapping for generic files. AgentClash has no Langfuse-specific importer, so you map the columns yourself.",
          sources: [LANGFUSE.exportUi, AC_SOURCES.datasets],
        },
        {
          text: "If your app emits OpenTelemetry, Langfuse accepts those traces directly, and `agentclash dataset import-traces <dataset-id> <file> --source otel` turns an OpenTelemetry JSON file into dataset candidates you review before use.",
          sources: [LANGFUSE.otel, AC_SOURCES.datasets],
        },
      ],
      related: [
        { label: "Agent regression testing", href: "/platform/agent-regression-testing" },
        { label: "Agent evals", href: "/agent-evals" },
      ],
    },
    faq: [
      {
        question: "Is AgentClash a Langfuse alternative?",
        answer:
          "Only in part. Langfuse is built for tracing, prompt management and evaluation of an application you already run, and AgentClash does no production tracing. AgentClash is the closer fit when you need to run several agents on the same task in sandboxes before release and fail a pull request on a regression.",
      },
      {
        question: "Can I use Langfuse and AgentClash together?",
        answer:
          "Yes, as separate tools: Langfuse for production tracing and prompt management, AgentClash for pre-release agent runs and CI gates. AgentClash has no Langfuse importer today; `agentclash dataset import-traces <dataset-id> <file> --source otel` accepts OpenTelemetry traces.",
      },
      {
        question: "Does Langfuse have a CI gate?",
        answer:
          "Yes. Langfuse experiments run in CI, and its GitHub Action fails the job when your script raises `RegressionError`. You write the threshold or baseline check. AgentClash ships the comparison as a command, `agentclash compare gate`, with exit codes for pass, fail, warning and insufficient evidence.",
      },
      {
        question: "Can Langfuse evaluate agent trajectories?",
        answer:
          "Yes. Langfuse code evaluators can check tool calls, arguments and step budgets, and LLM judges can read a whole trace. AgentClash declares its trajectory checks in the challenge pack and applies them to every agent in the run.",
      },
      {
        question: "How much does each cost?",
        answer:
          "AgentClash is Free at $0, Pro at $49/month ($39/month billed annually), Team at $100/month ($80/month billed annually) and Enterprise custom. Langfuse Cloud is Hobby free, Core $29/month, Pro $199/month and Enterprise $2,499/month, plus usage beyond the included units. Both can be self-hosted for free. Prices were checked on 2026-12-25.",
      },
      {
        question: "Are both open source?",
        answer:
          "Yes. AgentClash is MIT for the whole repository. Langfuse is MIT except code in its `ee/` directories, which uses a separate license.",
      },
    ],
  },
  {
    name: "MLflow",
    hub: {
      license: "Apache-2.0",
      selfHost: "Yes, free",
      ciGate: "pytest plugin (`@mlflow.test`)",
      pickIf: "You already track experiments or models in MLflow and want traces and evals beside them.",
    },
    lastChecked: "2026-12-25",
    category: "open-source AI engineering platform",
    intro: {
      answer: "MLflow is an Apache-2.0 platform for tracing, evaluating and managing LLM apps, agents and ML models. AgentClash runs several agents on the same task in separate sandboxes before release and gates CI on the comparison. A team can use MLflow for traces and experiment history and AgentClash for release decisions.",
      competitor: "you want open-source tracing, evaluation datasets, LLM judges and a model registry in one self-hosted server, especially if your team already uses MLflow.",
      agentclash: "you need agents to act inside isolated sandboxes, a head-to-head run on one task and a gate with separate pass, fail, warning and insufficient-evidence results.",
    },
    metaTitle: "AgentClash vs MLflow: Sandboxed Agent Runs vs Open-Source Tracing",
    metaDescription:
      "MLflow traces and evaluates LLM apps, agents and models under Apache-2.0; AgentClash runs agents on the same task in sandboxes and gates CI. Compared with sources.",
    summary: {
      competitor: {
        text: "MLflow describes itself as an open-source AI engineering platform for agents, LLMs and ML models. Its GenAI side covers tracing, evaluation datasets, built-in and custom LLM judges, prompt management and an AI Gateway. You call `mlflow.genai.evaluate()` with a dataset, a function that runs your agent and a list of scorers, then read the results in the MLflow UI.",
        sources: [MLFLOW.repo, MLFLOW.docs, MLFLOW.agents],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Production tracing on open standards. MLflow Tracing is compatible with OpenTelemetry, has one-line integrations for frameworks such as LangChain, DSPy and Pydantic AI, and keeps the data on your own infrastructure. AgentClash does not trace live traffic.",
        sources: [MLFLOW.tracing],
      },
      {
        text: "Automatic evaluation of live traces. LLM judges can score a sampled share of traces or whole conversations as they are logged, with filters for environment or status.",
        sources: [MLFLOW.automatic],
      },
      {
        text: "Statistical run comparison. `mlflow.genai.compare_evaluations()` pairs a baseline and a candidate row by row and reports a confidence interval and p-value for each scorer. MLflow marks the feature experimental.",
        sources: [MLFLOW.compare],
      },
      {
        text: "Regression tests as pytest functions. `@mlflow.test` records every test in a session under one MLflow run, so the CI result stays with the rest of your evaluation history.",
        sources: [MLFLOW.regression],
      },
      {
        text: "Choice of metrics. Third-party scorer integrations include DeepEval, Ragas, Arize Phoenix, TruLens, Guardrails AI and Google ADK, all called through the same evaluate function.",
        sources: [MLFLOW.scorers],
      },
      {
        text: "Conversation simulation. A simulator plays a user with a goal and a persona for a set number of turns, and session-level judges score completeness or user frustration.",
        sources: [MLFLOW.multiTurn],
      },
      {
        text: "One home for classic ML and agents. The same server also holds experiment tracking and the model registry. The repository had about 30,000 GitHub stars when this page was checked.",
        sources: [MLFLOW.selfHost, MLFLOW.repo],
      },
    ],
    agentclashBetter: [
      {
        text: "AgentClash runs the agent in a sandbox. Each attempt gets its own E2B, Docker or Kubernetes sandbox with real files and a shell. MLflow calls a predict function that you host, so isolating the agent and resetting its files is your job.",
        sources: [AC_SOURCES.sandbox, MLFLOW.agents],
      },
      {
        text: "One run compares several agents. Every deployment in a run gets the same challenge pack, tools and limits. In MLflow you evaluate each agent version in its own run and compare the runs afterwards.",
        sources: [AC_SOURCES.runs, MLFLOW.compare],
      },
      AC_POINTS.ciGate(
        "MLflow gates through pytest assertions that you write for each behavior.",
        [MLFLOW.regression],
      ),
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
      {
        text: "Tasks are YAML challenge packs with the tool policy, limits and scoring in one versioned file, so a reviewer can read the test without reading Python.",
        sources: [AC_SOURCES.writePack],
      },
    ],
    criteria: {
      sandbox: {
        text: "None documented for running agents; `evaluate()` calls your predict function. Self-hosted servers can run code-based scorers in Docker containers without network access (experimental).",
        sources: [MLFLOW.agents, MLFLOW.jobContainers],
      },
      concurrency: {
        text: "Partly. Each evaluation run scores one predict function. You evaluate a baseline and a candidate on the same data, then compare the two runs.",
        sources: [MLFLOW.compare],
      },
      replay: {
        text: "Trace view in the MLflow UI with each LLM call, tool call and retrieval step, plus latency and token usage. Evaluation results link to their traces.",
        sources: [MLFLOW.tracing, MLFLOW.agents],
      },
      ciGating: {
        text: "A pytest plugin. Tests marked `@mlflow.test` run scorers and assert that they pass, and a failed test fails the CI job.",
        sources: [MLFLOW.regression],
      },
      selfHost: {
        text: "Yes, free. Run `mlflow server` locally, use the Docker Compose project, or deploy the official Helm chart to Kubernetes.",
        sources: [MLFLOW.selfHost],
      },
      license: { text: "Apache-2.0.", sources: [MLFLOW.repo] },
      price: {
        text: "Free and open source; you pay for infrastructure and judge-model calls. Databricks and other cloud vendors sell managed versions at their own prices.",
        sources: [MLFLOW.tracing, MLFLOW.selfHost],
      },
      tracing: {
        text: "Yes. Production tracing with OpenTelemetry support and automatic LLM-judge evaluation on sampled traces and sessions.",
        sources: [MLFLOW.tracing, MLFLOW.automatic],
      },
    },
    faq: [
      { question: "Is AgentClash an MLflow alternative?", answer: "For agent release testing, yes. For tracing, model registry and experiment tracking, no. MLflow records and scores what your agent did. AgentClash runs the agents itself, each in a sandbox, and compares them on the same task." },
      { question: "Can I use MLflow and AgentClash together?", answer: "Yes. Trace production with MLflow and use AgentClash for pre-release runs. AgentClash has no MLflow importer, but `agentclash dataset import-traces <dataset-id> <file> --source otel` accepts OpenTelemetry traces." },
      { question: "Does MLflow run agents in a sandbox?", answer: "Not according to its evaluation docs. MLflow calls the predict function you provide. Its experimental job containers isolate code-based scorers, not the agent under test." },
      { question: "Can MLflow block a pull request?", answer: "Yes. Write regression tests with `@mlflow.test`, run them with pytest in CI, and make that job a required check." },
      { question: "Which is open source?", answer: "Both. MLflow is Apache-2.0 and AgentClash is MIT. You can self-host either one for free." },
    ],
  },
  {
    name: "OpenAI Evals",
    hub: {
      license: "MIT, datasets licensed separately",
      selfHost: "Runs locally, free",
      ciGate: "None documented",
      pickIf: "You need the open-source benchmark registry. The hosted Evals product shut down on November 30, 2026.",
    },
    lastChecked: "2026-12-25",
    category: "open-source eval framework",
    intro: {
      answer: "OpenAI Evals now means the open-source openai/evals repository. OpenAI shut down its hosted Evals API and dashboard on November 30, 2026, and its migration guide points to Promptfoo. AgentClash is another option if you need to run tool-using agents on the same task in sandboxes and gate releases.",
      competitor: "you want the MIT-licensed framework and its registry of benchmarks, and you are happy to run Python from the command line and read JSONL logs.",
      agentclash: "you are moving off the hosted Evals product and what you test is an agent that uses tools, not a single model response.",
    },
    metaTitle: "AgentClash vs OpenAI Evals: Options After the Hosted Evals Shutdown",
    metaDescription:
      "OpenAI shut down its hosted Evals API and dashboard on November 30, 2026. See what the openai/evals repo still does and where AgentClash fits, with sources.",
    summary: {
      competitor: {
        text: "The name covers two things. The openai/evals repository is a framework for evaluating LLMs and LLM systems, with an open registry of benchmarks. The hosted Evals API and dashboard were a separate product, and OpenAI shut them down on November 30, 2026. This page compares AgentClash with the repository.",
        sources: [OPENAI_EVALS.repo, OPENAI_EVALS.migrate, OPENAI_EVALS.deprecations],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "A ready-made benchmark registry. The repository ships existing evals that you can run by name with `oaieval`. AgentClash ships no built-in benchmark packs.",
        sources: [OPENAI_EVALS.repo, OPENAI_EVALS.run],
      },
      {
        text: "Simple local use. Install it with `pip install evals`, set an API key and run an eval from the terminal. There is no server or account beyond your model provider.",
        sources: [OPENAI_EVALS.repo],
      },
      {
        text: "Model-graded evals in YAML. You can use the existing templates for exact match and model grading without writing evaluation code.",
        sources: [OPENAI_EVALS.repo],
      },
      {
        text: "A clean split between task and solver. The beta Solvers interface separates the evaluation from the system that attempts it, which suits research on prompting and tool strategies.",
        sources: [OPENAI_EVALS.solvers],
      },
      {
        text: "Resumable eval sets. `oaievalset` records finished evals and picks up where it stopped after a crash.",
        sources: [OPENAI_EVALS.run],
      },
    ],
    agentclashBetter: [
      {
        text: "Built for agents that act. Every agent gets its own sandbox with files, a shell and a tool policy. The OpenAI Evals docs describe calling a completion function or solver from your machine, and individual evals set up their own Docker environments when they need one.",
        sources: [AC_SOURCES.sandbox, OPENAI_EVALS.completion, OPENAI_EVALS.webTasks],
      },
      {
        text: "Several agents in one run. An `oaieval` command evaluates one completion function. An AgentClash run sends several deployments through the same challenge pack and ranks them.",
        sources: [AC_SOURCES.runs, OPENAI_EVALS.run],
      },
      AC_POINTS.ciGate("The openai/evals run guide does not describe a baseline or CI gate.", [
        OPENAI_EVALS.run,
      ]),
      {
        text: "A web app for reviewing results. AgentClash shows a replay timeline and scorecard for each agent. OpenAI Evals writes local JSONL logs and mentions a third-party viewer that it does not support.",
        sources: [AC_SOURCES.replay, OPENAI_EVALS.run],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
      {
        text: "An importer for OpenAI-format data. `agentclash dataset import <dataset-id> <file> --format openai` brings exported examples into an AgentClash dataset.",
        sources: [AC_SOURCES.datasets],
      },
    ],
    criteria: {
      sandbox: {
        text: "No general agent sandbox is documented. `oaieval` calls a completion function or solver from your machine. Some evals, such as the multi-step web tasks, start their own Docker containers.",
        sources: [OPENAI_EVALS.run, OPENAI_EVALS.webTasks],
      },
      concurrency: {
        text: "No. Each command evaluates one completion function. Samples run in parallel, with 10 threads by default.",
        sources: [OPENAI_EVALS.run],
      },
      replay: {
        text: "Local JSONL event logs that you read in a text editor or parse yourself. Logging to Snowflake is optional.",
        sources: [OPENAI_EVALS.run, OPENAI_EVALS.repo],
      },
      ciGating: {
        text: "Not documented in the run guide. You would parse the logs and set your own threshold.",
        sources: [OPENAI_EVALS.run],
      },
      selfHost: {
        text: "Yes. It is a Python package that runs on your own machine and needs Python 3.9 or later.",
        sources: [OPENAI_EVALS.repo],
      },
      license: {
        text: "MIT for the code. Several bundled datasets carry their own licenses.",
        sources: [OPENAI_EVALS.license],
      },
      price: {
        text: "Free. You pay for the model API calls that the evals make.",
        sources: [OPENAI_EVALS.repo],
      },
      tracing: {
        text: "No. The framework runs evals on datasets. The hosted dashboard and its datasets are gone.",
        sources: [OPENAI_EVALS.repo, OPENAI_EVALS.deprecations],
      },
    },
    faq: [
      { question: "Is OpenAI Evals shut down?", answer: "The hosted Evals API and dashboard shut down on November 30, 2026. The open-source openai/evals repository is still on GitHub under the MIT license. Its most recent commit on main was from April 2026 when this page was checked." },
      { question: "What does OpenAI recommend instead of the hosted Evals product?", answer: "OpenAI's migration guide shows how to recreate an evaluation in Promptfoo. That fits prompt and model-output tests. See the AgentClash vs Promptfoo page if you are choosing between that route and sandboxed agent runs." },
      { question: "Is AgentClash an OpenAI Evals alternative?", answer: "For agents, yes. AgentClash runs tool-using agents in sandboxes, compares several in one run and gates CI on a baseline. For single-response benchmarks from the public registry, the OpenAI repository or Promptfoo is a closer match." },
      { question: "Can I bring OpenAI Evals data into AgentClash?", answer: "AgentClash imports OpenAI-format dataset files with `agentclash dataset import <dataset-id> <file> --format openai`. You need a file you exported before the shutdown. Graders have to be rewritten as AgentClash validators or judges." },
      { question: "Does openai/evals support agents?", answer: "In part. Its README points tool-using agents to the Completion Function Protocol, and a beta Solvers interface handles multi-turn tasks. It does not document a shared sandbox for the agent under test." },
    ],
  },
  {
    name: "DeepEval",
    hub: {
      license: "Apache-2.0",
      selfHost: "Runs locally, free",
      ciGate: "pytest assertions",
      pickIf: "You want agent, RAG and chat metrics as pytest tests in your own repository.",
    },
    lastChecked: "2026-12-25",
    category: "open-source LLM evaluation framework",
    intro: {
      answer: "DeepEval is an Apache-2.0 framework that scores LLM apps and agents with ready-made metrics inside pytest. AgentClash runs complete agents on the same task in separate sandboxes and compares them with a baseline. DeepEval fits unit tests in your code; AgentClash fits the release decision for the whole agent.",
      competitor: "your team writes Python and wants research-backed metrics, traces and pass thresholds next to its existing tests.",
      agentclash: "the agent changes files or runs commands, you need a clean environment for each attempt, or you are choosing between several agents.",
    },
    metaTitle: "AgentClash vs DeepEval: Sandboxed Agent Runs vs pytest Metrics",
    metaDescription:
      "DeepEval scores LLM apps and agents with pytest metrics under Apache-2.0; AgentClash runs agents on the same task in sandboxes with a baseline gate. With sources.",
    summary: {
      competitor: {
        text: "DeepEval describes itself as an open-source LLM evaluation framework that is similar to pytest but specialized for testing LLM apps. It evaluates end-to-end outputs, complete agent trajectories and individual steps. The metrics use LLM judges, statistical methods or NLP models. Confident AI, the company behind it, sells a hosted platform for sharing results and monitoring production.",
        sources: [DEEPEVAL.repo],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Metric range. Agent metrics include task completion, tool correctness, argument correctness, step efficiency, plan adherence and plan quality. There are separate sets for RAG, multi-turn chat, voice and MCP.",
        sources: [DEEPEVAL.repo],
      },
      {
        text: "It lives in your test suite. `deepeval test run` runs pytest files, so an engineer can add an LLM check beside a normal unit test.",
        sources: [DEEPEVAL.ci],
      },
      {
        text: "Component-level scoring. Metrics can attach to one retriever, tool call or sub-agent inside a trace, which shows which part of the app got worse.",
        sources: [DEEPEVAL.tracing, DEEPEVAL.agents],
      },
      {
        text: "Framework integrations. The README lists LangChain, LangGraph, Pydantic AI, CrewAI, OpenAI Agents, Google ADK, Mastra and others.",
        sources: [DEEPEVAL.repo],
      },
      {
        text: "Local storage in an open format. Test runs can be saved as JSON files or in a SQLite database on your own disk, with no account.",
        sources: [DEEPEVAL.local],
      },
      {
        text: "Synthetic data. DeepEval generates single-turn and multi-turn test cases and can simulate voice calls against an agent.",
        sources: [DEEPEVAL.repo],
      },
      {
        text: "Community. The repository had about 20,000 GitHub stars when this page was checked.",
        sources: [DEEPEVAL.repo],
      },
    ],
    agentclashBetter: [
      {
        text: "A fresh environment for each attempt. AgentClash starts a sandbox for every agent, so file edits and shell commands cannot leak into the next run. DeepEval calls your app from the pytest process, and its CI docs do not describe a sandbox for the agent.",
        sources: [AC_SOURCES.sandbox, DEEPEVAL.ci],
      },
      {
        text: "Head-to-head runs of complete agents. One run gives several deployments the same task, tools and limits. DeepEval's Arena G-Eval picks the better of several outputs you supply with an LLM judge; it does not run the agents for you.",
        sources: [AC_SOURCES.runs, DEEPEVAL.arena],
      },
      AC_POINTS.ciGate("DeepEval fails a build when a metric misses its threshold in a pytest assertion.", [
        DEEPEVAL.ci,
      ]),
      {
        text: "Shared replay without a second product. The open-source AgentClash web app includes replay and scorecards for the team. DeepEval sends shared reports to the hosted Confident AI platform.",
        sources: [AC_SOURCES.replay, AC_SOURCES.selfHost, DEEPEVAL.repo],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "None documented. The test calls your app from the pytest process, wherever that runs.",
        sources: [DEEPEVAL.ci],
      },
      concurrency: {
        text: "Partly. Test cases run concurrently, up to 20 at a time by default. Arena G-Eval compares several outputs for the same input with a blinded LLM judge.",
        sources: [DEEPEVAL.flags, DEEPEVAL.arena],
      },
      replay: {
        text: "Traces with nested spans that you open locally with `deepeval inspect`. Shared reports need a Confident AI account.",
        sources: [DEEPEVAL.tracing, DEEPEVAL.local, DEEPEVAL.repo],
      },
      ciGating: {
        text: "Yes, through pytest. `assert_test()` fails the test when a metric misses its threshold, and `deepeval test run` works in any CI system.",
        sources: [DEEPEVAL.ci],
      },
      selfHost: {
        text: "Yes. It is a Python package (3.10 or later) that runs on your machine. The hosted Confident AI platform is separate.",
        sources: [DEEPEVAL.repo],
      },
      license: { text: "Apache-2.0.", sources: [DEEPEVAL.license] },
      price: {
        text: "The framework is free. You pay for judge-model calls. Confident AI has a free plan and paid plans from $200/month.",
        sources: [DEEPEVAL.repo, CONFIDENT.pricing],
      },
      tracing: {
        text: "Tracing is for evaluation runs. Production monitoring is part of Confident AI.",
        sources: [DEEPEVAL.tracing, DEEPEVAL.repo],
      },
    },
    faq: [
      { question: "Is AgentClash a DeepEval alternative?", answer: "Only for some jobs. DeepEval scores outputs and traces inside your Python tests. AgentClash runs the agents, isolates them in sandboxes and compares them with a baseline. If you need a metric library, choose DeepEval." },
      { question: "Can I use DeepEval and AgentClash together?", answer: "Yes. Keep DeepEval for fast checks on prompts, retrieval and single steps. Run AgentClash before a release, when the complete agent has to finish a task in a clean environment." },
      { question: "Does DeepEval evaluate agent trajectories?", answer: "Yes. Its docs describe trajectory-based evaluation over the complete ordered trace, plus component-level checks on one tool call or model call." },
      { question: "What is the difference between DeepEval and Confident AI?", answer: "DeepEval is the open-source framework. Confident AI is the hosted platform from the same company, with shared reports, dataset management, production tracing and alerts." },
      { question: "Which is open source?", answer: "Both. DeepEval is Apache-2.0. AgentClash is MIT, including its web app and API server." },
    ],
  },
  {
    name: "Galileo",
    hub: {
      license: "Commercial, Apache-2.0 Python SDK",
      selfHost: "On-premises option",
      ciGate: "Unit-test assertions on average scores",
      pickIf: "You use Splunk or need runtime guardrails. Galileo is now Splunk Agent Observability.",
    },
    lastChecked: "2026-12-25",
    category: "agent observability, now part of Splunk",
    intro: {
      answer: "Galileo became Splunk Agent Observability on August 7, 2026. It traces, evaluates and guards AI agents in production, as a hosted service or on your own servers. AgentClash does its work before release: it runs agents on the same task in sandboxes and gates CI on regressions.",
      competitor: "you need live tracing, agent metrics and guardrails for a deployed agent, or your operations team already works in Splunk.",
      agentclash: "you need to choose between agents or block a bad change before it ships, and you want an MIT-licensed tool that you can self-host for free.",
    },
    metaTitle: "AgentClash vs Galileo (Splunk Agent Observability): Compared",
    metaDescription:
      "Galileo is now Splunk Agent Observability, with tracing, agent evaluators and guardrails. AgentClash tests agents in sandboxes before release. With sources.",
    summary: {
      competitor: {
        text: "The Galileo docs say that Galileo is now Splunk Agent Observability as of August 7, 2026. Customers who joined before that date keep using the Galileo docs, and newer customers use the Splunk docs. Splunk describes the product as an observability, evaluation and production guardrail platform for generative AI and agentic applications.",
        sources: [GALILEO.rename, GALILEO.home],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Runtime guardrails. Agent Control checks LLM and tool inputs and outputs while the agent runs and can block prompt injection, harmful content or leaked personal data. AgentClash does not sit in the request path.",
        sources: [GALILEO.control],
      },
      {
        text: "Agent evaluators out of the box. The list includes action completion, action advancement, agent efficiency, agent flow, tool selection quality, tool errors and reasoning coherence.",
        sources: [GALILEO.evaluators],
      },
      {
        text: "Production sessions. Traces and spans roll up into sessions, so you can follow one conversation across several steps or services.",
        sources: [GALILEO.sessions],
      },
      {
        text: "Experiment comparison. The UI compares up to five experiments and shows the difference in outputs, evaluator scores, latency and token usage.",
        sources: [GALILEO.compare],
      },
      {
        text: "Deployment choice for large companies. Splunk operates the hosted version inside Splunk Observability Cloud. The on-premises version can run in an air-gapped environment.",
        sources: [GALILEO.home],
      },
    ],
    agentclashBetter: [
      {
        text: "AgentClash runs the agent in a sandbox. Each attempt has its own files, shell and tool policy. Splunk experiments run a prompt or call your application function, and the experiment docs do not describe an isolated environment for the agent.",
        sources: [AC_SOURCES.sandbox, GALILEO.experiments],
      },
      {
        text: "Several agents in one run. Each Splunk experiment covers one configuration, and you select experiments to compare afterwards. AgentClash sends several deployments through one challenge pack.",
        sources: [AC_SOURCES.runs, GALILEO.compare],
      },
      AC_POINTS.ciGate(
        "In Splunk Agent Observability you write a unit test that runs an experiment and asserts on the average score.",
        [GALILEO.unitTests],
      ),
      AC_POINTS.selfHostMit(
        "The on-premises version of Splunk Agent Observability is part of a commercial product.",
        [GALILEO.home],
      ),
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "None documented for running agents. Experiments run a prompt or call your application code.",
        sources: [GALILEO.experiments],
      },
      concurrency: {
        text: "Partly. You run one experiment per configuration and compare two to five of them side by side.",
        sources: [GALILEO.compare],
      },
      replay: {
        text: "Sessions, traces and spans for each model call and tool call, plus a side-by-side experiment view.",
        sources: [GALILEO.sessions, GALILEO.compare],
      },
      ciGating: {
        text: "Run an experiment inside a unit test and assert on the average evaluator score. The docs cover development and CI/CD use.",
        sources: [GALILEO.unitTests],
      },
      selfHost: {
        text: "Yes, as a customer-managed on-premises deployment. It can run air-gapped.",
        sources: [GALILEO.home],
      },
      license: {
        text: "Commercial platform. The Splunk Agent Observability Python SDK is Apache-2.0.",
        sources: [GALILEO.home, GALILEO.sdk],
      },
      price: {
        text: "Splunk's pricing page lists a starting price of $100 per month, billed annually, for 1.2 million spans a year. Usage is billed on ingested GenAI spans and evaluator tokens.",
        sources: [GALILEO.pricing, GALILEO.billing],
      },
      tracing: {
        text: "Yes. Production tracing, evaluators on live agent streams and runtime controls.",
        sources: [GALILEO.home, GALILEO.control],
      },
    },
    faq: [
      { question: "Is Galileo now part of Splunk?", answer: "Yes. The Galileo docs state that Galileo is Splunk Agent Observability as of August 7, 2026. Older customers still use the Galileo docs, and customers who joined after that date use the Splunk documentation." },
      { question: "Is AgentClash a Galileo alternative?", answer: "For testing before release, yes. For production tracing and runtime guardrails, no. AgentClash runs agents on fixed tasks in sandboxes and does not observe live traffic." },
      { question: "Can I use Splunk Agent Observability and AgentClash together?", answer: "Yes, as separate tools. Watch production in Splunk, turn a failure into an AgentClash task, and rerun it against each candidate. AgentClash has no Splunk importer; it accepts OpenTelemetry traces with `--source otel`." },
      { question: "How much does each cost?", answer: "Splunk lists Agent Observability from $100 per month, billed annually, for 1.2 million spans a year. AgentClash has a $0 plan, Pro at $49/month and Team at $100/month, and it is free to self-host. One meters spans and the other meters eval runs, so price your own volume." },
      { question: "Which is open source?", answer: "AgentClash is MIT for the whole repository. Splunk Agent Observability is a commercial product with an Apache-2.0 Python SDK." },
    ],
  },
  {
    name: "Patronus AI",
    hub: {
      license: "Retired product",
      selfHost: "Not offered",
      ciGate: "Retired",
      pickIf: "You want its published research, such as TRAIL. The evaluation platform is no longer offered.",
    },
    lastChecked: "2026-12-25",
    category: "AI research lab, evaluation platform retired",
    intro: {
      answer: "Patronus AI has retired its LLM evaluation platform. Its docs say the evaluation API, SDKs, evaluators, Lynx, GLIDER and Percival are no longer offered as products. The company is now a research lab that builds training data and simulated environments. If you need an agent evaluation tool today, you need another product.",
      competitor: "you want its public research, such as the TRAIL benchmark of annotated agent traces, or training environments for a model you are building.",
      agentclash: "you need a working evaluation product: agents on the same task in sandboxes, with replay, scorecards and a CI gate.",
    },
    metaTitle: "AgentClash vs Patronus AI: Its Evaluation Platform Is Retired",
    metaDescription:
      "Patronus AI has retired its evaluation platform, including Percival, Lynx and GLIDER. See what is still available and which tools replace it, with sources.",
    summary: {
      competitor: {
        text: "Patronus AI calls itself a behavioral research lab for AI. Its documentation site says the LLM evaluation platform is retired and no longer offered. The company's current work covers reinforcement learning environments and digital world models for agents that operate in software.",
        sources: [PATRONUS.home, PATRONUS.docs],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Research on finding agent errors. TRAIL is a benchmark of 148 human-annotated agent traces with 841 labeled errors, drawn from GAIA and SWE-bench agents. It tests whether a model can find the step that went wrong.",
        sources: [PATRONUS.percival, PATRONUS.trail],
      },
      {
        text: "Open research artifacts. The TRAIL repository is MIT-licensed. The FinanceBench dataset has 10,231 questions about public companies, and the Lynx and GLIDER papers are still public.",
        sources: [PATRONUS.trailRepo, PATRONUS.docs],
      },
      {
        text: "Training environments. The lab builds simulated workplaces and training data for frontier models. AgentClash tests agents and does not sell training environments.",
        sources: [PATRONUS.home, PATRONUS.docs],
      },
    ],
    agentclashBetter: [
      {
        text: "It is available. You can sign up for a hosted plan or self-host AgentClash today. The Patronus SDK needs an API key, and new users cannot sign up.",
        sources: [AC_SOURCES.pricing, AC_SOURCES.selfHost, PATRONUS.docs],
      },
      AC_POINTS.selfHostMit(
        "You keep a working copy if the vendor changes direction, which is worth weighing after a platform retirement.",
        [PATRONUS.docs],
      ),
      {
        text: "Replay for diagnosing failures. Percival is retired, and Patronus AI points to a research benchmark in its place. AgentClash gives each agent a replay timeline and scorecard, so a reviewer can find the failing step.",
        sources: [AC_SOURCES.replay, PATRONUS.percival],
      },
      {
        text: "Same-task comparisons in sandboxes. One run sends several agents through one challenge pack, each in its own sandbox.",
        sources: [AC_SOURCES.runs, AC_SOURCES.sandbox],
      },
      AC_POINTS.ciGate("The Patronus evaluation API is retired, so it can no longer back a CI check.", [
        PATRONUS.docs,
      ]),
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "Not offered as an evaluation product. Patronus AI builds simulated environments for training models.",
        sources: [PATRONUS.docs, PATRONUS.home],
      },
      concurrency: { text: "Not available. The evaluation platform is retired.", sources: [PATRONUS.docs] },
      replay: {
        text: "Not available. Percival is retired. TRAIL, a related benchmark for finding errors in agent traces, is public.",
        sources: [PATRONUS.percival],
      },
      ciGating: {
        text: "Not available. The evaluation API and SDKs are retired.",
        sources: [PATRONUS.docs],
      },
      selfHost: {
        text: "Not offered. Clients with a contract have an offline copy of the old documentation.",
        sources: [PATRONUS.docs],
      },
      license: {
        text: "The platform was commercial and is retired. The TRAIL benchmark repository is MIT.",
        sources: [PATRONUS.docs, PATRONUS.trailRepo],
      },
      price: {
        text: "No evaluation plan is sold. The old pricing address now leads to a contact page.",
        sources: [PATRONUS.docs, PATRONUS.contact],
      },
      tracing: {
        text: "Not available. Production evaluation ended with the platform.",
        sources: [PATRONUS.docs],
      },
    },
    faq: [
      { question: "Is Patronus AI still available for LLM evaluation?", answer: "No. The Patronus AI docs say the evaluation platform is retired and no longer offered. That covers the evaluation API, SDKs, evaluators, Lynx, GLIDER and Percival." },
      { question: "What is a good Patronus AI alternative?", answer: "It depends on what you used. For testing agents before release, AgentClash runs them on the same task in sandboxes and gates CI. For tracing and online evaluation, look at Langfuse, Arize Phoenix, Braintrust or LangSmith. For hallucination and RAG metrics, look at DeepEval or Ragas." },
      { question: "What happened to Percival?", answer: "Percival is retired. Patronus AI points readers to TRAIL, its public benchmark for finding the step where an agent went wrong." },
      { question: "Can I still use Lynx or GLIDER?", answer: "Patronus AI retired both as products and says the papers stay public. Check the license on any copy of the model weights before you use it commercially." },
      { question: "How do I move Patronus evaluations to AgentClash?", answer: "There is no Patronus importer. Export your examples as JSONL or CSV, import them with `agentclash dataset import <dataset-id> <file> --format jsonl`, and rewrite each evaluator as an AgentClash validator or LLM judge." },
    ],
  },
  {
    name: "Ragas",
    hub: {
      license: "Apache-2.0",
      selfHost: "Runs locally, free",
      ciGate: "pytest assertions",
      pickIf: "You need retrieval metrics and test-set generation for a RAG app.",
    },
    lastChecked: "2026-12-25",
    category: "open-source RAG and agent evaluation library",
    intro: {
      answer: "Ragas is an Apache-2.0 Python library of metrics for RAG pipelines, with a smaller set for agents and tool use. AgentClash runs complete agents in sandboxes and compares them on the same task. Use Ragas to score retrieval and answers, and AgentClash to decide whether an agent can do the job.",
      competitor: "your main question is whether retrieval found the right context and the answer stayed faithful to it.",
      agentclash: "your agent calls tools, edits files or holds a longer conversation, and you need to compare candidates before release.",
    },
    metaTitle: "AgentClash vs Ragas: Sandboxed Agent Runs vs RAG Metrics",
    metaDescription:
      "Ragas is an Apache-2.0 library of RAG and agent metrics; AgentClash runs agents on the same task in sandboxes with replay and a CI gate. Compared, with sources.",
    summary: {
      competitor: {
        text: "Ragas describes itself as a toolkit for evaluating and optimizing LLM applications, with LLM-based and traditional metrics and test data generation. It runs in Python and works with frameworks such as LangChain and with observability tools. The repository now lives under the vibrantlabsai organization on GitHub.",
        sources: [RAGAS.repo],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "RAG metrics. Context precision, context recall, noise sensitivity, response relevancy and faithfulness each measure a different way a retrieval pipeline can fail.",
        sources: [RAGAS.metrics],
      },
      {
        text: "Test-set generation. Ragas builds evaluation questions from your own documents, which helps when you have a knowledge base but no labeled examples.",
        sources: [RAGAS.repo, RAGAS.observability],
      },
      {
        text: "Focused agent metrics. Topic adherence, tool call accuracy, tool call F1 and agent goal accuracy score a recorded conversation and its tool calls against a reference.",
        sources: [RAGAS.agents],
      },
      {
        text: "Small footprint. It is a Python package with no server, so you can call a metric from a notebook, a script or a test.",
        sources: [RAGAS.repo],
      },
      {
        text: "Parameterized experiments. The `@experiment` decorator runs your function over a dataset, and you can pass a different model or temperature to each run.",
        sources: [RAGAS.experiments, RAGAS.benchmark],
      },
      {
        text: "Community. The repository had more than 16,000 GitHub stars when this page was checked.",
        sources: [RAGAS.repo],
      },
    ],
    agentclashBetter: [
      {
        text: "AgentClash runs the agent. Ragas scores outputs, retrieved context and messages that your application already produced. AgentClash starts each agent in its own sandbox and records what it does.",
        sources: [AC_SOURCES.sandbox, RAGAS.experiments],
      },
      {
        text: "One run compares several agents on the same task, with the same tools and limits. With Ragas you run an experiment for each configuration and compare the result files.",
        sources: [AC_SOURCES.runs, RAGAS.benchmark],
      },
      AC_POINTS.ciGate("Ragas documents pytest checks that assert a score stays within a range.", [
        RAGAS.ci,
      ]),
      {
        text: "Replay and scorecards in a shared web app. Ragas has no trace viewer of its own, and its guide sends traces to Arize Phoenix.",
        sources: [AC_SOURCES.replay, RAGAS.observability],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "None. Ragas calls your application function or scores data you already collected.",
        sources: [RAGAS.experiments],
      },
      concurrency: {
        text: "Partly. A parameterized experiment runs the same dataset once per model, and a guide shows how to compare the results.",
        sources: [RAGAS.experiments, RAGAS.benchmark],
      },
      replay: {
        text: "No viewer of its own. Results are saved for you to inspect, and the observability guide uses Arize Phoenix for traces.",
        sources: [RAGAS.experiments, RAGAS.observability],
      },
      ciGating: {
        text: "Through pytest. The docs set `in_ci=True` for more reproducible scores and assert that each score stays in a range.",
        sources: [RAGAS.ci],
      },
      selfHost: {
        text: "Yes. It is a Python package that runs in your own environment.",
        sources: [RAGAS.repo],
      },
      license: { text: "Apache-2.0.", sources: [RAGAS.repo] },
      price: {
        text: "Free. You pay for the LLM and embedding calls that the metrics make. The README lists no paid plan.",
        sources: [RAGAS.repo],
      },
      tracing: {
        text: "No tracing backend. It can score data that you export from an observability tool.",
        sources: [RAGAS.repo, RAGAS.observability],
      },
    },
    faq: [
      { question: "Is AgentClash a Ragas alternative?", answer: "Not for RAG metrics. Ragas measures retrieval quality and answer faithfulness. AgentClash is the better fit when you need to run tool-using agents, compare several and gate a release." },
      { question: "Can I use Ragas and AgentClash together?", answer: "Yes. Score your retrieval pipeline with Ragas while you tune it, then test the complete agent in AgentClash before you ship. The two tools have no built-in integration." },
      { question: "Does Ragas evaluate agents?", answer: "Yes, from recorded messages. It has metrics for tool call accuracy, tool call F1, topic adherence and agent goal accuracy. Its README still lists the agent evaluation project template as coming soon." },
      { question: "Can Ragas run in CI?", answer: "Yes. The docs show pytest tests that call `evaluate()` with `in_ci=True` and assert that each score stays inside a range. The docs warn that this mode costs more." },
      { question: "Which is open source?", answer: "Both. Ragas is Apache-2.0 and AgentClash is MIT." },
    ],
  },
  {
    name: "Maxim AI",
    hub: {
      license: "Commercial, Apache-2.0 Python SDK",
      selfHost: "Enterprise",
      ciGate: "GitHub Action test runs",
      pickIf: "You want hosted simulation, evaluation and monitoring for a chat or voice agent.",
    },
    lastChecked: "2026-12-25",
    category: "agent simulation, evaluation and observability platform",
    intro: {
      answer: "Maxim AI is a hosted platform that simulates user conversations, evaluates prompts and agents, and monitors them in production. AgentClash runs tool-using agents on the same task in separate sandboxes and gates CI on the result. Maxim tests an agent you host behind an API; AgentClash gives each agent a clean environment to work in.",
      competitor: "you build a chat or voice agent and want simulated users, human review, dashboards and live monitoring in one hosted product.",
      agentclash: "your agent works on files, code or other tools, you want the whole stack under an MIT license, or you prefer a flat price to a price per seat.",
    },
    metaTitle: "AgentClash vs Maxim AI: Sandboxed Agent Runs vs Simulation Suite",
    metaDescription:
      "Maxim AI simulates, evaluates and monitors chat and voice agents; AgentClash runs agents on the same task in sandboxes with a CI gate. Pricing and sources included.",
    summary: {
      competitor: {
        text: "Maxim AI describes its product as an end-to-end platform for the simulation, evaluation and observability of AI agents and applications. It has four parts: experimentation with prompts, evaluation, observability and a data engine. The company also makes Bifrost, an open-source LLM gateway that now leads its main website.",
        sources: [MAXIM.overview, MAXIM.bifrost],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Conversation simulation. You describe a scenario and a user persona, and Maxim plays the user across several turns. Voice simulation is also available.",
        sources: [MAXIM.simulation, MAXIM.pricing],
      },
      {
        text: "Production monitoring. Online evaluations score sessions, traces and single spans with sampling rules. Alerts go to Slack, PagerDuty or OpsGenie.",
        sources: [MAXIM.online, MAXIM.tracing],
      },
      {
        text: "Work without code. Product teams can compare prompts, build agents, run tests and read reports in the UI.",
        sources: [MAXIM.overview, MAXIM.pricing],
      },
      {
        text: "Human review. The platform supports human evaluation, and it lists reviewers managed by Maxim among its plan features.",
        sources: [MAXIM.overview, MAXIM.pricing],
      },
      {
        text: "Baseline reports. The comparison dashboard puts several test runs together and shows changes in scores, cost, tokens and latency against a base run.",
        sources: [MAXIM.compare],
      },
      {
        text: "No need to move your agent. Maxim calls the HTTP endpoint you already run and fills the request from a dataset.",
        sources: [MAXIM.endpoint],
      },
    ],
    agentclashBetter: [
      {
        text: "A sandbox for each agent. AgentClash starts a separate environment with files, a shell and a tool policy for every attempt. Maxim sends requests to your endpoint, so resetting the state behind it is up to you.",
        sources: [AC_SOURCES.sandbox, MAXIM.endpoint],
      },
      {
        text: "Several agents in one run on the same challenge pack, with a ranked result.",
        sources: [AC_SOURCES.runs],
      },
      AC_POINTS.selfHostMit("Maxim offers self-hosting as an enterprise deployment option.", [
        MAXIM.selfHost,
        MAXIM.pricing,
      ]),
      AC_POINTS.ciGate("Maxim has a GitHub Action that starts a test run and returns its result and failed rows.", [
        MAXIM.ci,
      ]),
      {
        text: "Flat plan prices: Pro $49/month and Team $100/month for a workspace. Maxim charges $29 per seat per month for Professional and $49 per seat for Business. AgentClash meters eval runs and Maxim meters seats and logs, so compare them at your own team size.",
        sources: [AC_SOURCES.pricing, MAXIM.pricing],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "None documented for running agents. Maxim calls your HTTP endpoint and scores the response.",
        sources: [MAXIM.endpoint],
      },
      concurrency: {
        text: "Partly. Plans list comparison runs for prompts and agents, and a dashboard compares finished test runs with a base run.",
        sources: [MAXIM.pricing, MAXIM.compare],
      },
      replay: {
        text: "Distributed traces of the request lifecycle, grouped into sessions, plus test-run reports.",
        sources: [MAXIM.tracing, MAXIM.online],
      },
      ciGating: {
        text: "GitHub Actions for prompts and HTTP agents. The action starts a test run on a pull request and returns the result, the failed rows and a report link.",
        sources: [MAXIM.ci],
      },
      selfHost: {
        text: "Enterprise. Maxim deploys everything in your VPC, or only the data plane with its hosted application connected to it.",
        sources: [MAXIM.selfHost, MAXIM.pricing],
      },
      license: {
        text: "Commercial platform. The Python SDK and the separate Bifrost gateway are Apache-2.0.",
        sources: [MAXIM.pricing, MAXIM.sdk, MAXIM.bifrost],
      },
      price: {
        text: "Developer: free for up to 3 seats and 10,000 logs a month. Professional: $29/seat/month. Business: $49/seat/month. Enterprise: custom.",
        sources: [MAXIM.pricing],
      },
      tracing: {
        text: "Yes. Production tracing, online evaluations on sessions, traces and spans, and alerts.",
        sources: [MAXIM.tracing, MAXIM.online],
      },
    },
    faq: [
      { question: "Is AgentClash a Maxim AI alternative?", answer: "For testing agents before release, yes. For simulated customers, no-code testing and production monitoring, Maxim AI covers more. AgentClash fits agents that need a sandbox and teams that want open-source code." },
      { question: "How much does each cost?", answer: "Maxim AI is free for up to 3 seats, then $29 or $49 per seat per month, with custom Enterprise pricing. AgentClash is free to self-host. Its hosted plans are $0, $49/month and $100/month with no per-seat charge." },
      { question: "Can I use Maxim AI and AgentClash together?", answer: "Yes, as separate tools. Simulate conversations and monitor production in Maxim, and run sandboxed release checks in AgentClash. There is no built-in integration between them." },
      { question: "Can I self-host Maxim AI?", answer: "Yes, on the Enterprise plan. Maxim offers a full deployment in your VPC or a hybrid with only the data plane in your cloud. AgentClash can be self-hosted from its public repository without a sales call." },
      { question: "Is Bifrost the same product as Maxim AI?", answer: "No. Bifrost is an open-source LLM gateway from the same company. The evaluation platform has its own pricing page and docs." },
    ],
  },
  {
    name: "Arize Phoenix",
    hub: {
      license: "Elastic License 2.0",
      selfHost: "Yes, free, all features",
      ciGate: "pytest, Vitest/Jest, or Harbor script",
      pickIf: "You want agent tracing and evals in one container that you run yourself.",
    },
    lastChecked: "2026-12-25",
    category: "self-hosted agent tracing and evaluation",
    intro: {
      answer: "Arize Phoenix is a free, self-hosted platform for tracing, evaluating and improving AI agents. AgentClash runs several agents on the same task in separate sandboxes and gates CI on a baseline. Phoenix shows what your agent did in production; AgentClash tests the next version before it ships.",
      competitor: "you want OpenTelemetry traces, live evaluators, datasets and experiments in one container with no feature limits.",
      agentclash: "you want the tool to run the agents, isolate them and rank them, with a built-in gate and an MIT license.",
    },
    metaTitle: "AgentClash vs Arize Phoenix: Release Gates vs Agent Tracing",
    metaDescription:
      "Arize Phoenix traces and evaluates agents and is free to self-host; AgentClash runs agents on the same task in sandboxes and gates CI. License, price and sources.",
    summary: {
      competitor: {
        text: "Phoenix describes itself as an open-source platform to trace, evaluate and improve AI agents. It stores each agent run as a trace, scores new traffic with evaluators, saves failures as dataset examples and runs experiments on them. Arize also sells Arize AX, a managed platform that reads the same trace data.",
        sources: [PHOENIX.docs],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Tracing for many stacks. OpenInference instrumentors cover Python, TypeScript, Java, Go and .NET, and Phoenix accepts any OpenTelemetry trace. It can also trace coding agents such as Claude Code, Codex and Cursor. AgentClash does not trace live traffic.",
        sources: [PHOENIX.docs],
      },
      {
        text: "Evaluators on live traffic. A project evaluator scores new spans, traces or sessions as they arrive, with a filter and a sampling rate.",
        sources: [PHOENIX.docs, PHOENIX.evaluators],
      },
      {
        text: "Simple, free self-hosting. Phoenix is one container with SQLite or PostgreSQL. Every feature is free, including single sign-on and roles, and it can run without internet access.",
        sources: [PHOENIX.docs, PHOENIX.selfHost],
      },
      {
        text: "Harbor results next to traces. A plugin records Harbor agent benchmarks as Phoenix experiments, with rewards, errors, tokens and a trace for each trial.",
        sources: [PHOENIX.harbor],
      },
      {
        text: "Tests in your own framework. Plugins for pytest, Vitest and Jest record each test run as an experiment.",
        sources: [PHOENIX.pytest, PHOENIX.docs],
      },
      {
        text: "Prompt work in the same place. The playground runs prompt versions side by side over a dataset, and tags mark the version your agent loads.",
        sources: [PHOENIX.docs],
      },
    ],
    agentclashBetter: [
      {
        text: "Sandboxed runs are built in. AgentClash starts the sandboxes, runs the agents and scores the result. With Phoenix, sandboxed agent trials come from Harbor, a separate tool that you install and configure.",
        sources: [AC_SOURCES.sandbox, PHOENIX.harbor],
      },
      {
        text: "One run ranks several agents on the same challenge pack. Phoenix records an experiment for each agent configuration and lets you compare them.",
        sources: [AC_SOURCES.runs, PHOENIX.harbor],
      },
      AC_POINTS.ciGate(
        "Phoenix fails CI through test assertions, or through a script from its docs that checks Harbor pass rates.",
        [PHOENIX.pytest, PHOENIX.harborCi],
      ),
      {
        text: "MIT license with no limit on offering it as a service. Phoenix uses the Elastic License 2.0, which does not let you provide the software to third parties as a hosted or managed service.",
        sources: [AC_SOURCES.license, PHOENIX.license],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
      AC_POINTS.traceImport("Phoenix"),
    ],
    criteria: {
      sandbox: {
        text: "Not built in for agents. The Harbor plugin records trials that Harbor runs in fresh sandboxes. Phoenix runs its own code evaluators in a sandbox.",
        sources: [PHOENIX.harbor, PHOENIX.evaluators],
      },
      concurrency: {
        text: "Partly. A Harbor job with three agent configurations becomes three experiments on one dataset. The playground runs prompt versions side by side.",
        sources: [PHOENIX.harbor, PHOENIX.docs],
      },
      replay: {
        text: "Step-by-step trace view with model calls, retrievals and tool calls, grouped into sessions, plus experiment comparison.",
        sources: [PHOENIX.docs],
      },
      ciGating: {
        text: "A failed pytest, Vitest or Jest test fails the job. For Harbor runs, the docs provide a script that fails when pass@1 or pass@k is below a threshold.",
        sources: [PHOENIX.pytest, PHOENIX.harborCi],
      },
      selfHost: {
        text: "Yes, free with every feature. One container on Docker, Kubernetes or a cloud service, with SQLite or PostgreSQL.",
        sources: [PHOENIX.docs, PHOENIX.selfHost],
      },
      license: {
        text: "Elastic License 2.0 for Phoenix. The client and OpenTelemetry packages and the OpenInference instrumentors are Apache-2.0.",
        sources: [PHOENIX.license, PHOENIX.docs],
      },
      price: {
        text: "Phoenix is free to self-host. Managed Arize AX: Free $0 (25,000 spans a month), Pro $50/month (50,000 spans), Enterprise custom.",
        sources: [PHOENIX.selfHost, PHOENIX.pricing],
      },
      tracing: {
        text: "Yes. OpenTelemetry tracing with evaluators that score new spans, traces and sessions.",
        sources: [PHOENIX.docs, PHOENIX.evaluators],
      },
    },
    faq: [
      { question: "Is AgentClash an Arize Phoenix alternative?", answer: "Only for release testing. Phoenix is built around traces, live evaluators and experiments. AgentClash is the closer fit when you want the tool to run several agents in sandboxes and return a gate verdict." },
      { question: "Can I use Arize Phoenix and AgentClash together?", answer: "Yes. Trace production in Phoenix, then import its data. AgentClash accepts Phoenix datasets with `agentclash dataset import <dataset-id> <file> --format phoenix` and Phoenix traces with `agentclash dataset import-traces <dataset-id> <file> --source phoenix`." },
      { question: "Is Arize Phoenix open source?", answer: "Arize describes Phoenix as open source and publishes the full code under the Elastic License 2.0. You can run and change it for your own company. You cannot offer it to others as a hosted service. AgentClash uses the MIT license." },
      { question: "Does Phoenix run agents in sandboxes?", answer: "Through Harbor. Harbor runs each trial in a fresh sandbox, and the Phoenix plugin records the reward and the trace. AgentClash includes the sandbox step in every tool-using run." },
      { question: "What is the difference between Phoenix and Arize AX?", answer: "Phoenix is the free version you host yourself. Arize AX is the managed platform, with a free tier, a $50/month Pro plan and an Enterprise plan that can be self-hosted." },
    ],
  },
  {
    name: "Confident AI",
    hub: {
      license: "Commercial, DeepEval is Apache-2.0",
      selfHost: "Enterprise",
      ciGate: "pytest with DeepEval, or a policy gate",
      pickIf: "You use DeepEval and want shared reports, annotation and production monitoring.",
    },
    lastChecked: "2026-12-25",
    category: "hosted AI quality platform from the DeepEval team",
    intro: {
      answer: "Confident AI is the hosted platform from the team behind DeepEval. It covers evaluation, tracing, annotation, alerts and red teaming for LLM apps. AgentClash runs complete agents on the same task in separate sandboxes and gates CI on a baseline. Confident AI fits ongoing quality work across a team; AgentClash fits release checks for agents that act.",
      competitor: "you like DeepEval metrics and want product managers, QA and domain experts to work on the same datasets and traces.",
      agentclash: "you need a clean sandbox for each agent, want to self-host without a license key, or want a lower entry price for a paid plan.",
    },
    metaTitle: "AgentClash vs Confident AI: Agent Release Gates vs AI Quality Suite",
    metaDescription:
      "Confident AI adds shared evals, tracing and monitoring to DeepEval; AgentClash runs agents on one task in sandboxes and gates CI. Prices and sources.",
    summary: {
      competitor: {
        text: "Confident AI describes itself as an AI quality platform with evals in development and observability in production. Teams test prompts and apps over HTTPS, run regression tests, trace live traffic, annotate outputs and get alerts. It is made by the company that maintains DeepEval.",
        sources: [CONFIDENT.docs, DEEPEVAL.repo],
      },
      agentclash: AGENTCLASH_SUMMARY,
    },
    competitorBetter: [
      {
        text: "Production monitoring. It traces live apps, runs online evaluations and sends alerts when quality, latency or cost crosses a threshold. AgentClash does not trace live traffic.",
        sources: [CONFIDENT.tracing, CONFIDENT.online],
      },
      {
        text: "DeepEval metrics in a UI. The pricing page lists more than 30 single-turn metrics and more than 15 multi-turn metrics, plus custom G-Eval and code metrics.",
        sources: [CONFIDENT.pricing],
      },
      {
        text: "Roles beyond engineering. The docs describe separate workflows for QA, product managers and annotators, and annotation queues start on the Starter plan.",
        sources: [CONFIDENT.docs, CONFIDENT.pricing],
      },
      {
        text: "Quick side-by-side checks. Arena sends one input to several prompts or connected apps at the same time and shows the results together.",
        sources: [CONFIDENT.arena],
      },
      {
        text: "Governance and red teaming. Teams can write policies and block a deployment that fails one with `confident-ai gate`. The pricing page lists the governance and red teaming modules above the Enterprise plan.",
        sources: [CONFIDENT.gate, CONFIDENT.pricing],
      },
      {
        text: "Prompt workflows. Prompts can be versioned, labeled, branched and reviewed before they go live.",
        sources: [CONFIDENT.pricing],
      },
    ],
    agentclashBetter: [
      {
        text: "A sandbox for each agent. AgentClash starts a separate environment for every attempt. Confident AI calls your app over HTTPS, or your CI job runs the evals on its own machine.",
        sources: [AC_SOURCES.sandbox, CONFIDENT.docs, CONFIDENT.ci],
      },
      {
        text: "Scored head-to-head agent runs. Confident AI recommends Arena for quick, qualitative comparisons and experiments for scored ones. AgentClash scores and ranks several agents in the same run.",
        sources: [AC_SOURCES.runs, CONFIDENT.arena],
      },
      AC_POINTS.selfHostMit(
        "Confident AI self-hosting needs an Enterprise plan, a license key and access to its private container images.",
        [CONFIDENT.selfHost],
      ),
      AC_POINTS.ciGate(
        "Confident AI's CI route is pytest with DeepEval, and its policy gate checks governance controls.",
        [CONFIDENT.ci, CONFIDENT.gate],
      ),
      {
        text: "Lower entry price for paid plans: Pro $49/month and Team $100/month, against Confident AI Starter at $200/month and Team at $2,000/month. The meters differ. AgentClash counts eval runs, and Confident AI counts trace data and evaluations.",
        sources: [AC_SOURCES.pricing, CONFIDENT.pricing],
      },
      AC_POINTS.multiTurn,
      AC_POINTS.regressions,
    ],
    criteria: {
      sandbox: {
        text: "None documented for running agents. The platform calls your app over HTTPS, and CI evals run on your own machine.",
        sources: [CONFIDENT.docs, CONFIDENT.ci],
      },
      concurrency: {
        text: "Yes for prompts and connected apps. Arena runs one input through several contestants at once, for quick qualitative checks.",
        sources: [CONFIDENT.arena],
      },
      replay: {
        text: "Trace, span and thread views with the inputs, outputs and scores of each step, plus shareable test reports.",
        sources: [CONFIDENT.tracing, CONFIDENT.pricing],
      },
      ciGating: {
        text: "pytest with DeepEval for end-to-end tests. A separate `confident-ai gate` command checks a project against its governance policy.",
        sources: [CONFIDENT.ci, CONFIDENT.gate],
      },
      selfHost: {
        text: "Enterprise plan with a license key. Terraform and Helm deploy it to AWS, GCP or Azure.",
        sources: [CONFIDENT.selfHost],
      },
      license: {
        text: "Commercial platform. DeepEval and the confident-trace SDK are Apache-2.0.",
        sources: [CONFIDENT.selfHost, DEEPEVAL.license, CONFIDENT.traceSdk],
      },
      price: {
        text: "Free $0 (2 seats, 1 project, 5 test runs a week). Starter $200/month. Team $2,000/month. Enterprise custom. Extra trace data costs from $1 per GB, and extra evaluations cost $1 per 1,000.",
        sources: [CONFIDENT.pricing],
      },
      tracing: {
        text: "Yes. Tracing through its SDKs or OpenTelemetry, online evaluations and alerts.",
        sources: [CONFIDENT.tracing, CONFIDENT.online],
      },
    },
    faq: [
      { question: "Is AgentClash a Confident AI alternative?", answer: "For release testing of agents, yes. For production monitoring, annotation and prompt management, no. AgentClash runs agents in sandboxes before release and does not watch live traffic." },
      { question: "How much does each cost?", answer: "Confident AI has a free plan, Starter at $200/month and Team at $2,000/month. AgentClash has a free plan, Pro at $49/month and Team at $100/month. They meter different things, so compare them at your own volume." },
      { question: "Can I use Confident AI and AgentClash together?", answer: "Yes. Use Confident AI and DeepEval for metrics, annotation and monitoring, and AgentClash for sandboxed runs before a release. There is no direct importer, but AgentClash accepts JSONL and CSV datasets." },
      { question: "Can I self-host Confident AI?", answer: "Yes, with an Enterprise plan. The docs say you need a license key and credentials for its private image registry. AgentClash can be self-hosted from its public repository at no cost." },
      { question: "Is Confident AI open source?", answer: "The platform is commercial. DeepEval, the evaluation framework from the same team, is Apache-2.0. AgentClash is MIT for the whole repository." },
    ],
  },
];

// Every row of a comparison's table, in display order.
export function comparisonRows(comparison: DetailedComparison): ComparisonTableRow[] {
  return [
    ...(comparison.extraCriteria ?? []),
    ...CRITERIA.map(({ key, label }) => ({
      label,
      agentclash: AGENTCLASH_CRITERIA[key],
      competitor: comparison.criteria[key],
    })),
  ];
}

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
