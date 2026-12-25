import { getDetailedComparison } from "./comparison-details";

// Single source of truth for the AgentClash competitor comparison.
//
// These columns and rows power BOTH the landing-page comparison section and the
// /compare pages (hub + per-competitor). Keeping them here prevents the two from
// drifting apart. Tags describe what each tool is for in neutral terms. Verdicts
// must match what the competitor's own docs say; the competitors with a full
// /compare page carry sourced, dated detail in comparison-details.ts.

export type MarkKind = "yes" | "partial" | "no";

export type ComparisonColumn = {
  name: string;
  tag: string;
  highlight?: boolean;
};

export const COMPARISON_COLUMNS: ComparisonColumn[] = [
  { name: "AgentClash", tag: "agent eval", highlight: true },
  { name: "Braintrust", tag: "evals + tracing" },
  { name: "LangSmith", tag: "evals + tracing" },
  { name: "Promptfoo", tag: "LLM testing" },
  { name: "Langfuse", tag: "LLM observability" },
  { name: "Arize Phoenix", tag: "LLM observability" },
  { name: "OpenAI Evals", tag: "eval framework" },
];

// One cell per COMPARISON_COLUMNS entry. Fixed-length tuple so a row with the
// wrong number of cells fails to compile (keep the length in sync with the
// number of columns if a competitor is ever added or removed).
export type Cells = readonly [
  MarkKind,
  MarkKind,
  MarkKind,
  MarkKind,
  MarkKind,
  MarkKind,
  MarkKind,
];

export type ComparisonRow = {
  label: string;
  sub: string;
  cells: Cells;
};

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    label: "Multi-turn agent loops",
    sub: "Think → tool → observe → repeat, for minutes, with a fresh environment. Not one prompt → one response.",
    cells: ["yes", "partial", "partial", "partial", "partial", "partial", "partial"],
  },
  {
    label: "Sandboxed tool execution",
    sub: "A fresh sandbox per agent: E2B microVMs on the hosted service, Docker or Kubernetes when self-hosted. Real files, real shell, real side effects.",
    // Braintrust: sandbox evals on Lambda/Modal (public preview) and a Harbor
    // plugin. LangSmith: GA microVM sandboxes, separate from experiments.
    // Arize Phoenix: a Harbor plugin records trials that Harbor runs in sandboxes.
    cells: ["yes", "partial", "partial", "partial", "no", "partial", "no"],
  },
  {
    label: "Same-task concurrent eval",
    sub: "Every model in a run gets the same task, tools, and limits, and the agents run in parallel.",
    // Braintrust: parallel playground matrix (prompt chaining only). Langfuse:
    // parallel experiments on one dataset, one version each. Arize Phoenix:
    // prompt versions side by side in the playground, one experiment per agent.
    cells: ["yes", "partial", "no", "partial", "partial", "partial", "no"],
  },
  {
    label: "Trajectory scoring",
    sub: "Judges the path as well as the final answer: tool-choice efficiency, recovery from error, scope discipline.",
    // LangSmith documents trajectory, tool-selection and argument checks.
    cells: ["yes", "partial", "yes", "partial", "partial", "partial", "no"],
  },
  {
    label: "Cross-provider tool-call normalisation",
    sub: "One schema across OpenAI, Anthropic, Gemini, xAI, Mistral, OpenRouter. Errors classified, retries sane.",
    cells: ["yes", "partial", "partial", "partial", "partial", "partial", "no"],
  },
  {
    label: "Four-vantage composite verdict",
    sub: "Deterministic + mathematic + behavioural + LLM, with consensus aggregation and weights you control.",
    cells: ["yes", "partial", "partial", "partial", "partial", "partial", "partial"],
  },
  {
    label: "Failures auto-promote to regression",
    sub: "Failed runs and production failures can be promoted into regression suites that later runs and CI gates rerun.",
    cells: ["yes", "partial", "partial", "partial", "partial", "partial", "no"],
  },
];

// Human-readable, crawlable cell labels for the semantic comparison <table> on
// the /compare pages (the landing page renders dot glyphs instead).
export const MARK_LABEL: Record<MarkKind, string> = {
  yes: "Yes",
  partial: "Partial",
  no: "No",
};

export const AGENTCLASH_COLUMN_INDEX = COMPARISON_COLUMNS.findIndex(
  (column) => column.highlight,
);

function toKebabCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function competitorSlug(name: string): string {
  return `agentclash-vs-${toKebabCase(name)}`;
}

export type Competitor = {
  name: string;
  tag: string;
  slug: string;
  // Per-row verdict for this competitor's own column, aligned to the
  // COMPARISON_ROWS order. Decoupled from COMPARISON_COLUMNS so a competitor can
  // have a dedicated /compare page without being added as a column to the
  // landing/hub capability matrix (which would make that table unreadably wide).
  verdicts: MarkKind[];
  // Honest, category-level note on where the competitor is the stronger fit.
  // Complimentary by design — establishes credibility and avoids overclaiming.
  whereItFits: string;
};

const COMPETITOR_NOTES: Record<string, string> = {
  Braintrust:
    "Braintrust is an observability and evaluation platform for AI agents: production tracing across six SDKs, online scoring of live traffic, versioned datasets, code-first evals, and a playground. Choose it when production tracing and scoring your live app are the priority.",
  LangSmith:
    "LangSmith is LangChain's platform for tracing, monitoring, and evaluating LLM apps and agents, with online evaluations, annotation queues, and experiment comparison. Choose it when production tracing and evaluation of an app you already run are the priority, especially on LangChain or LangGraph.",
  Promptfoo:
    "Promptfoo is an excellent open-source, config-first tool for prompt testing and red-teaming across providers. It's a great fit for fast, declarative assertions over model outputs.",
  Langfuse:
    "Langfuse is an open-source AI engineering platform: tracing and observability, prompt management, LLM-as-a-judge evaluation, and datasets with experiments, in the cloud or self-hosted. Choose it when tracing, prompt management, and analytics over production LLM calls matter most.",
  "Arize Phoenix":
    "Arize Phoenix is a self-hosted platform for tracing, evaluating, and improving AI agents, free with every feature under the Elastic License 2.0. Choose it when you want OpenTelemetry traces, live evaluators, and experiments in one container.",
  "OpenAI Evals":
    "OpenAI Evals is an MIT-licensed framework and benchmark registry on GitHub. OpenAI shut down the separate hosted Evals API and dashboard on November 30, 2026. The repository fits when you want to score model outputs against datasets from the command line.",
};

// Competitors that appear as columns in the landing/hub capability matrix.
// Their per-row verdicts are read straight out of COMPARISON_ROWS so the matrix
// and the per-competitor pages can never drift apart.
const matrixCompetitors: Competitor[] = COMPARISON_COLUMNS.map(
  (column, columnIndex) => ({ column, columnIndex }),
)
  .filter(({ column }) => !column.highlight)
  .map(({ column, columnIndex }) => ({
    name: column.name,
    tag: column.tag,
    slug: competitorSlug(column.name),
    verdicts: COMPARISON_ROWS.map((row) => row.cells[columnIndex]),
    whereItFits: COMPETITOR_NOTES[column.name] ?? "",
  }));

// Additional competitors with dedicated /compare pages but intentionally NOT
// shown as columns in the landing/hub capability matrix (that table stays at six
// tools so it remains readable). Each verdict tuple is aligned to
// COMPARISON_ROWS order and reflects the tool's current, documented
// capabilities. The agent-native frameworks below (Inspect AI, Harbor) ship
// sandboxes and parallel multi-model runs, so their verdicts say so; their
// /compare pages use the sourced criteria in comparison-details.ts.
type ExtendedCompetitor = {
  name: string;
  tag: string;
  whereItFits: string;
  verdicts: Cells;
};

const EXTENDED_COMPETITORS: ExtendedCompetitor[] = [
  {
    name: "DeepEval",
    tag: "LLM eval framework",
    whereItFits:
      "DeepEval is an open-source, pytest-style LLM evaluation framework with ready-made metrics such as tool correctness and task completion, plus multi-turn simulation, run locally or in CI. Choose it when you want metrics on outputs and traces inside your existing test suite.",
    // multi-turn (sim, trace-based), no sandbox, no race, trajectory (tool
    // correctness/trace), cross-provider judges, composite (many metrics), CI
    // dataset regression.
    verdicts: ["partial", "no", "no", "partial", "partial", "partial", "partial"],
  },
  {
    name: "Galileo",
    tag: "agent observability, now Splunk",
    whereItFits:
      "Galileo became Splunk Agent Observability on August 7, 2026. It combines production tracing, agent evaluators such as tool selection quality and action completion, and runtime guardrails. Choose it when observing and guarding live agents matters most.",
    verdicts: ["partial", "no", "no", "partial", "partial", "partial", "no"],
  },
  {
    name: "Patronus AI",
    tag: "AI research, eval platform retired",
    whereItFits:
      "Patronus AI has retired its LLM evaluation platform, including Percival, and now works as a research lab on training data and simulated environments. Its public research, such as the TRAIL benchmark for finding errors in agent traces, is still available.",
    // The evaluation platform is retired, so none of the capabilities apply.
    verdicts: ["no", "no", "no", "no", "no", "no", "no"],
  },
  {
    name: "Ragas",
    tag: "RAG & agent eval",
    whereItFits:
      "Ragas is an excellent open-source evaluation framework for RAG and agentic workflows, with metrics like agent goal accuracy and tool-call accuracy over complete traces. Pick it when retrieval quality and trace-based agent metrics are the focus.",
    verdicts: ["partial", "no", "no", "partial", "partial", "no", "no"],
  },
  {
    name: "Maxim AI",
    tag: "agent simulation & observability",
    whereItFits:
      "Maxim AI is a strong end-to-end platform for agent simulation, evaluation, and observability with cross-functional workflows. Choose it when you want a hosted lifecycle suite spanning experimentation through production monitoring.",
    // Simulation/multi-turn yes-ish, no microVM sandbox race, trajectory
    // partial, observability-first, composite evaluators, CI partial.
    verdicts: ["partial", "no", "no", "partial", "partial", "partial", "partial"],
  },
  {
    name: "MLflow",
    tag: "MLOps & agent eval",
    whereItFits:
      "MLflow is an Apache-2.0 platform for tracing, evaluating, and managing LLM apps, agents, and ML models, with third-party scorers from DeepEval, Ragas, Phoenix, and others. Choose it when you want traces, evals, and experiment tracking in one self-hosted server.",
    verdicts: ["partial", "no", "no", "partial", "partial", "partial", "partial"],
  },
  {
    name: "Inspect AI",
    tag: "open-source eval framework",
    whereItFits:
      "Inspect AI is an open-source Python framework for frontier AI evaluations from the UK AI Security Institute and Meridian Labs: datasets, solvers, tools, and scorers, over 200 ready-made evals in inspect_evals, and per-sample sandboxes (Docker built in; Kubernetes, Daytona, Modal, Proxmox, and others as extensions). Choose it when you want to author and run evaluations yourself in Python.",
    // Agent-eval framework: ReAct and multi-agent loops, per-sample sandboxes,
    // eval_set runs several models in parallel, over 20 model providers. No
    // documented failure-to-regression promotion.
    verdicts: ["yes", "yes", "yes", "partial", "yes", "partial", "no"],
  },
  {
    name: "Harbor",
    tag: "agent evaluation harness",
    whereItFits:
      "Harbor is the open-source (Apache-2.0) framework from the creators of Terminal-Bench for running agents, models, and tasks in sandboxes in parallel, and the official harness for Terminal-Bench-2.0. It runs existing agents such as Claude Code, OpenHands, and Codex CLI on Docker or about 30 remote sandbox providers, records ATIF trajectories, and generates rollouts for RL. Choose it for public benchmarks, broad sandbox choice, and RL post-training.",
    // Harness with real sandboxes; a job lists several agents/models on the same
    // tasks. Agents use their own harness, so tool-call normalisation and the
    // composite verdict don't map cleanly. No documented regression promotion.
    verdicts: ["yes", "yes", "yes", "partial", "partial", "partial", "no"],
  },
  {
    name: "Confident AI",
    tag: "hosted LLM eval platform",
    whereItFits:
      "Confident AI is the hosted evaluation platform from the team behind DeepEval: research-backed metrics, tracing and observability, datasets, red-teaming, and regression testing in CI, all in a managed cloud UI. Choose it when you want DeepEval's metrics plus a hosted dashboard, annotation, and monitoring without running the infrastructure yourself.",
    // Hosted DeepEval-style platform: metric and trace evaluation, no microVM
    // sandbox and no same-task concurrent races.
    verdicts: ["partial", "no", "no", "partial", "partial", "partial", "partial"],
  },
];

export const COMPETITORS: Competitor[] = [
  ...matrixCompetitors,
  ...EXTENDED_COMPETITORS.map((competitor) => ({
    name: competitor.name,
    tag: competitor.tag,
    slug: competitorSlug(competitor.name),
    verdicts: [...competitor.verdicts],
    whereItFits: competitor.whereItFits,
  })),
];

export function getCompetitorBySlug(slug: string): Competitor | undefined {
  return COMPETITORS.find((competitor) => competitor.slug === slug);
}

export type CompetitorRow = {
  label: string;
  sub: string;
  agentclash: MarkKind;
  competitor: MarkKind;
};

// Per-row AgentClash-vs-competitor verdict pairs for a single competitor page.
export function competitorRows(competitor: Competitor): CompetitorRow[] {
  return COMPARISON_ROWS.map((row, index) => ({
    label: row.label,
    sub: row.sub,
    agentclash: row.cells[AGENTCLASH_COLUMN_INDEX],
    competitor: competitor.verdicts[index],
  }));
}

// Answer-shaped Q&A for a competitor page (rendered visibly + as FAQPage JSON-LD).
// Competitors with a sourced detailed comparison use its hand-written FAQ.
export function competitorFaq(
  competitor: Competitor,
): Array<{ question: string; answer: string }> {
  const detailed = getDetailedComparison(competitor.name);
  if (detailed) return detailed.faq;
  return [
    {
      question: `Is AgentClash a ${competitor.name} alternative?`,
      answer: `They overlap in places. ${competitor.whereItFits} AgentClash runs tool-using agents on the same task, each in its own sandbox, scores the full trajectory, and gates CI on regressions. Pick the one that matches the job you need done, or use both.`,
    },
    {
      question: `What is the difference between AgentClash and ${competitor.name}?`,
      answer: `${competitor.name} is categorized here as ${competitor.tag}. AgentClash focuses on multi-turn agents that take actions: every agent in a run gets the same task, tools, and limits in its own sandbox, and the scorecard covers the trajectory as well as the final output.`,
    },
    {
      question: `Can I use AgentClash and ${competitor.name} together?`,
      answer: `Yes. They are separate tools, so you can keep ${competitor.name} for what it does well and add AgentClash for sandboxed agent runs and CI regression gates.`,
    },
  ];
}
