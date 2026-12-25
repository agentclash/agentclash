import { COMPETITORS } from "./comparison-data";
import { getDetailedComparison } from "./comparison-details";

// Content for the top of the /compare hub. The page and its Markdown export both
// read it from here. Table cells come from the `hub` field of each sourced
// comparison, and every fact in the alternatives lists is on the linked page.

export type HubRow = {
  name: string;
  slug: string;
  category: string;
  license: string;
  selfHost: string;
  ciGate: string;
  pickIf: string;
};

export const HUB_ROWS: HubRow[] = COMPETITORS.flatMap(({ name, slug }) => {
  const detailed = getDetailedComparison(name);
  return detailed ? [{ name, slug, category: detailed.category, ...detailed.hub }] : [];
});

export const HUB_ANSWER = {
  title: "Which agent evals tool should you use?",
  paragraphs: [
    "It depends on the job. For production tracing and online scoring, start with LangSmith, Braintrust, Langfuse or Arize Phoenix. For metrics inside a Python test suite, use DeepEval, MLflow or Ragas. For research and public benchmarks, use Inspect AI or Harbor. To run several agents on the same task in sandboxes and block a pull request when one regresses, use AgentClash.",
    "Three names on older lists have changed. OpenAI shut down its hosted Evals API and dashboard on November 30, 2026. Patronus AI retired its evaluation platform. Galileo is now Splunk Agent Observability.",
  ],
};

export const HUB_TABLE = {
  title: `${HUB_ROWS.length} agent evals tools at a glance`,
  description:
    "The order is not a ranking. Each name links to a full comparison that cites the vendor's own docs, pricing page or license.",
  columns: ["Tool", "What it is", "License", "Self-host", "CI gate", "Pick it if"],
};

export type AlternativesList = {
  id: string;
  title: string;
  intro: string;
  options: Array<{ name: string; reason: string }>;
};

export const ALTERNATIVES: AlternativesList[] = [
  {
    id: "langsmith-alternatives",
    title: "LangSmith alternatives",
    intro:
      "LangSmith Plus costs $39 per seat per month, and self-hosting is an add-on to the Enterprise plan. Look elsewhere if you need free self-hosting, a price that does not grow with seats, or agent tests before release.",
    options: [
      { name: "Langfuse", reason: "for open-source tracing and prompt management that you can self-host for free." },
      { name: "Arize Phoenix", reason: "for tracing, live evaluators and experiments in one container, with every feature free to self-host." },
      { name: "Braintrust", reason: "for a hosted platform with unlimited users on its free Starter plan." },
      { name: "MLflow", reason: "for Apache-2.0 tracing and evals next to your experiment tracking." },
      { name: "AgentClash", reason: "for running several agents on the same task in sandboxes before release. It does not trace production traffic, so it replaces only the testing part of LangSmith." },
    ],
  },
  {
    id: "braintrust-alternatives",
    title: "Braintrust alternatives",
    intro:
      "Braintrust Pro costs $249 per month. Self-hosting puts the data plane in your cloud while Braintrust keeps running the control plane. Look elsewhere if you need a lower entry price, a complete self-hosted stack or sandboxed agent runs.",
    options: [
      { name: "Langfuse", reason: "for tracing, datasets and experiments with free self-hosting or a $29 per month cloud plan." },
      { name: "LangSmith", reason: "for teams on LangChain or LangGraph that also want human annotation queues." },
      { name: "Confident AI", reason: "for DeepEval metrics with shared reports, annotation and monitoring." },
      { name: "Promptfoo", reason: "for free, MIT-licensed YAML tests and red teaming from the command line." },
      { name: "AgentClash", reason: "for sandboxed head-to-head agent runs and a CI gate, with the whole stack under MIT. It does not trace production traffic, so keep a tracing tool beside it." },
    ],
  },
];

// Path for an alternatives entry: its comparison page, or the AgentClash
// product page for AgentClash itself.
export function alternativeHref(name: string): string {
  const competitor = COMPETITORS.find((item) => item.name === name);
  return competitor ? `/compare/${competitor.slug}` : "/platform/agent-evaluation";
}

function alternativesAnswer({ intro, options }: AlternativesList): string {
  return `${options.map((option) => `${option.name} ${option.reason}`).join(" ")} ${intro}`;
}

export const HUB_FAQ = [
  {
    question: "What are the best agent evals tools?",
    answer: HUB_ANSWER.paragraphs[0],
  },
  ...ALTERNATIVES.map((list) => ({
    question: `What are the best ${list.title}?`,
    answer: alternativesAnswer(list),
  })),
];
