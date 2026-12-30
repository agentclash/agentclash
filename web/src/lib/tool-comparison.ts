import { competitorSlug } from "./comparison-data";
import {
  HARBOR,
  INSPECT,
  PROMPTFOO,
  type ComparisonCell,
  type SourcedPoint,
} from "./comparison-details";

// Content for /compare/inspect-ai-vs-harbor-vs-promptfoo, which compares three
// other tools with each other. The page and its Markdown export both read it.
//
// The rules in comparison-details.ts apply here too: every tool cell links a
// public source that says what the cell says. Set lastChecked (UTC date) only
// after re-checking all of the facts below.

export const TOOL_COMPARISON_TOOLS = ["Inspect AI", "Harbor", "Promptfoo"] as const;

export type ToolName = (typeof TOOL_COMPARISON_TOOLS)[number];

export type ToolComparisonRow = {
  label: string;
  cells: Record<ToolName, ComparisonCell>;
};

export const TOOL_COMPARISON = {
  path: "/compare/inspect-ai-vs-harbor-vs-promptfoo",
  name: "Inspect AI vs Harbor vs Promptfoo",
  lastChecked: "2026-12-30",
  metaTitle: "Inspect AI vs Harbor vs Promptfoo: Which One Fits?",
  metaDescription:
    "Inspect AI, Harbor and Promptfoo compared on test format, sandboxes, coding agents, CI gates, license and price. See which one fits your evals, with sources.",
  intro:
    "Use Inspect AI to write evals in Python, Harbor to run coding agents on benchmark tasks in containers, and Promptfoo to test prompts and apps from a YAML config or red-team them. All three are open source and run on your own machine.",
  harborNote:
    "Harbor here means the agent evaluation framework from the creators of Terminal-Bench, not the container registry with the same name.",
  pickIf: {
    "Inspect AI":
      "you write evals in Python, want its library of over 200 ready-made evaluations, or need custom solvers, scorers and tools.",
    Harbor:
      "you want to run Terminal-Bench, compare existing coding agents on the same tasks, or generate rollouts for RL.",
    Promptfoo:
      "you want YAML test cases across model providers, red teaming, or a command that fails a CI job when tests fail.",
  } satisfies Record<ToolName, string>,
  summaries: {
    "Inspect AI": {
      text: "A Python framework for AI evaluations, developed by the UK AI Security Institute and Meridian Labs. A task combines a dataset, a solver that produces an answer, and a scorer that grades it. The solver can be one model call or a full agent with tools.",
      sources: [INSPECT.home, INSPECT.repo],
    },
    Harbor: {
      text: "A framework from the creators of Terminal-Bench for evaluating and optimizing agents and models, and the official harness for Terminal-Bench-2.0. An agent attempts a task inside a sandbox, then a test script writes a numeric reward.",
      sources: [HARBOR.repo, HARBOR.tasks],
    },
    Promptfoo: {
      text: "A CLI and library for evaluating model responses and red-teaming LLM apps. You list prompts, providers and assertions in a config file, then compare the outputs side by side. Promptfoo is now part of OpenAI and remains MIT licensed.",
      sources: [PROMPTFOO.readme],
    },
  } satisfies Record<ToolName, SourcedPoint>,
  rows: [
    {
      label: "What you write",
      cells: {
        "Inspect AI": {
          text: "Python: a dataset, a solver and a scorer.",
          sources: [INSPECT.home],
        },
        Harbor: {
          text: "A task directory: an instruction, an environment such as a Dockerfile, a reference solution and a test script.",
          sources: [HARBOR.tasks],
        },
        Promptfoo: {
          text: "A YAML config with prompts, providers, test cases and assertions. Custom checks can be JavaScript.",
          sources: [PROMPTFOO.agents],
        },
      },
    },
    {
      label: "Ready-made tests",
      cells: {
        "Inspect AI": {
          text: "Over 200 pre-built evaluations.",
          sources: [INSPECT.repo],
        },
        Harbor: {
          text: "Terminal-Bench, plus third-party benchmarks such as SWE-Bench and Aider Polyglot.",
          sources: [HARBOR.repo],
        },
        Promptfoo: {
          text: "Generated red-team probes. You write the eval test cases for your own app.",
          sources: [PROMPTFOO.readme, PROMPTFOO.pricing],
        },
      },
    },
    {
      label: "Sandbox",
      cells: {
        "Inspect AI": {
          text: "Docker is built in, and each sample gets its own instance. Kubernetes, Daytona, Modal, Proxmox and others are external packages. The built-in `local` option has no isolation.",
          sources: [INSPECT.sandboxing],
        },
        Harbor: {
          text: "Docker by default. Podman, Apple Container and Singularity also run locally, and there are more than 30 remote options, including Daytona, E2B, Modal and GKE.",
          sources: [HARBOR.sandboxes],
        },
        Promptfoo: {
          text: "Not by default. `copy_working_dir` gives each call a fresh workspace, but the docs say a workspace is not a sandbox and advise a container for untrusted agents. Some agent providers have their own sandbox mode.",
          sources: [PROMPTFOO.agents],
        },
      },
    },
    {
      label: "Coding agents",
      cells: {
        "Inspect AI": {
          text: "Claude Code and Codex CLI through the Inspect SWE package, a built-in ReAct agent, or your own agent.",
          sources: [INSPECT.agents],
        },
        Harbor: {
          text: "Runs existing agents such as Claude Code, OpenHands and Codex CLI.",
          sources: [HARBOR.repo],
        },
        Promptfoo: {
          text: "Providers for the OpenAI Codex SDK, Claude Agent SDK, OpenCode SDK and Open Interpreter.",
          sources: [PROMPTFOO.agents],
        },
      },
    },
    {
      label: "Several models on the same task",
      cells: {
        "Inspect AI": {
          text: "Yes. An eval set takes a list of models and balances the work across them.",
          sources: [INSPECT.evalSets],
        },
        Harbor: {
          text: "Yes. A job config lists several agents, each with its own model.",
          sources: [HARBOR.configs],
        },
        Promptfoo: {
          text: "Yes. The same test cases run against each provider, with results side by side.",
          sources: [PROMPTFOO.readme],
        },
      },
    },
    {
      label: "Inspecting a run",
      cells: {
        "Inspect AI": {
          text: "Inspect View shows message histories and scoring decisions for each sample.",
          sources: [INSPECT.logViewer],
        },
        Harbor: {
          text: "A local viewer shows trajectory, reward, cost and timing. `--record` adds a replay of workspace file changes.",
          sources: [HARBOR.viewer, HARBOR.replay],
        },
        Promptfoo: {
          text: "A web viewer compares outputs and grading results. OpenTelemetry traces can show the tool calls behind a response.",
          sources: [PROMPTFOO.webUi, PROMPTFOO.tracing],
        },
      },
    },
    {
      label: "CI gate",
      cells: {
        "Inspect AI": {
          text: "No CI gate page in the docs index. You would script a check on the eval logs.",
          sources: [INSPECT.docsIndex, INSPECT.logViewer],
        },
        Harbor: {
          text: "No CI gate page in the docs index. You would script a check on the rewards.",
          sources: [HARBOR.docsIndex, HARBOR.tasks],
        },
        Promptfoo: {
          text: "Built in. `promptfoo eval` exits with code 100 when a test fails or the pass rate drops below `PROMPTFOO_PASS_RATE_THRESHOLD`.",
          sources: [PROMPTFOO.cli, PROMPTFOO.ci],
        },
      },
    },
    {
      label: "Hosting",
      cells: {
        "Inspect AI": {
          text: "A Python package that you run on your own machine or infrastructure.",
          sources: [INSPECT.home],
        },
        Harbor: {
          text: "A Python package that you run yourself. Harbor Hub can run jobs remotely.",
          sources: [HARBOR.repo, HARBOR.hosted],
        },
        Promptfoo: {
          text: "A local CLI. There is a self-hosted results server, which the docs do not recommend for production, plus Enterprise cloud and on-premise plans.",
          sources: [PROMPTFOO.selfHost, PROMPTFOO.pricing],
        },
      },
    },
    {
      label: "License",
      cells: {
        "Inspect AI": { text: "MIT.", sources: [INSPECT.license] },
        Harbor: { text: "Apache-2.0.", sources: [HARBOR.license] },
        Promptfoo: { text: "MIT.", sources: [PROMPTFOO.readme] },
      },
    },
    {
      label: "Price",
      cells: {
        "Inspect AI": {
          text: "Free. You pay for model calls and any cloud sandboxes.",
          sources: [INSPECT.repo],
        },
        Harbor: {
          text: "The framework is free. Harbor Hub is $0/month for Developer or $200/month for Team, plus usage.",
          sources: [HARBOR.repo, HARBOR.pricing],
        },
        Promptfoo: {
          text: "Community is free, with up to 10,000 red-team probes a month. Enterprise and On-Premise prices are custom.",
          sources: [PROMPTFOO.pricing],
        },
      },
    },
  ] satisfies ToolComparisonRow[] as ToolComparisonRow[],
  faq: [
    {
      question: "What is the difference between Inspect AI, Harbor and Promptfoo?",
      answer:
        "Inspect AI is a Python framework for writing evals. Harbor runs agents on containerized tasks and scores the result with a test script. Promptfoo runs YAML test cases against model providers and adds red teaming.",
    },
    {
      question: "Which one should I use to benchmark coding agents?",
      answer:
        "Start with Harbor if you want Terminal-Bench or want to run agents such as Claude Code and Codex CLI as they are. Use Inspect AI if you need custom Python scoring around the agent. Promptfoo can test coding agents too, but you have to supply the container if the agent is untrusted.",
    },
    {
      question: "Which one can fail a pull request?",
      answer:
        "Promptfoo has this built in: `promptfoo eval` exits with a non-zero code when a test fails or the pass rate falls below your threshold. We found no CI gate page in the Inspect AI or Harbor docs, so with those you would write a script that reads the results and sets the exit code.",
    },
    {
      question: "Are Inspect AI, Harbor and Promptfoo free?",
      answer:
        "All three can be used for free. Inspect AI and Promptfoo are MIT licensed and Harbor is Apache-2.0. You still pay for model calls and cloud sandboxes. Harbor Hub and Promptfoo Enterprise are optional paid services.",
    },
    {
      question: "Can I use them together?",
      answer:
        "Yes, as separate tools. For example, you could run Promptfoo checks on each pull request and schedule longer Harbor or Inspect AI benchmarks. Each has its own test format, so plan to maintain the tests separately.",
    },
  ],
};

// AgentClash's own page about each tool, for readers who want that comparison.
export const TOOL_COMPARISON_LINKS = TOOL_COMPARISON_TOOLS.map((name) => ({
  label: `AgentClash vs ${name}`,
  href: `/compare/${competitorSlug(name)}`,
}));

export function isToolComparisonMember(name: string): boolean {
  return (TOOL_COMPARISON_TOOLS as readonly string[]).includes(name);
}
