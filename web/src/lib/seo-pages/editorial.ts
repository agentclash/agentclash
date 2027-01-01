import type { SeoPageConfig } from "./types";

type EditorialData = Pick<
  SeoPageConfig,
  "answer" | "checklist" | "editorial" | "proofPoints" | "workflow" | "relatedLinks"
>;

export const EDITORIAL: Record<string, EditorialData> = {
  "/open-source-ai-agent-evaluation": {
    editorial: { title: "What can I inspect and operate myself?", example: "Inspect expr-eval-arena.yaml and the self-host setup.", limitation: "Self-hosting requires operating the stack" },
    proofPoints: ["Read the expression evaluator YAML and its scoring configuration.", "Follow the self-host setup before running your own workload."],
    workflow: [{ title: "Inspect the pack", text: "Read the expression evaluator YAML and its scoring configuration." }, { title: "Operate the stack", text: "Follow the self-host setup before running your own workload." }],
    relatedLinks: [
      { title: "Self host", text: "Set up and operate the AgentClash stack.", href: "/docs/getting-started/self-host" },
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
    ],
  },
  "/agent-evals": {
    editorial: { title: "How do I run my first eval?", example: "Define a small YAML task with a check, validate and publish the pack, then create a run with a deployment.", limitation: "A single task is a starting point, not coverage of production" },
    proofPoints: ["Define a task, tools and evaluation checks in YAML.", "Validate and publish the pack, then create a run using a deployment."],
    workflow: [{ title: "Write a small pack", text: "Define a task, tools and evaluation checks in YAML." }, { title: "Validate and run", text: "Validate and publish the pack, then create a run using a deployment." }],
    relatedLinks: [
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
      { title: "CI/CD agent gates", text: "Turn a passing eval into a release gate.", href: "/docs/guides/ci-cd-agent-gates" },
      { title: "Agent trajectory evaluation", text: "Check tool choice, arguments, order, errors and recovery at each step.", href: "/agent-trajectory-evaluation" },
      { title: "Agent regression testing", text: "Schedule regression runs and gate pull requests.", href: "/platform/agent-regression-testing" },
      { title: "AI agent evaluation tools compared", text: "Compare 14 tools on price, license, self-hosting, CI gates and tracing.", href: "/blog/top-ai-agent-evaluation-tools-2026" },
    ],
  },
  "/llm-agent-evaluation": {
    editorial: { title: "Why inspect the trajectory as well as the answer?", example: "An evaluator can return -3 for -7/2 yet still fail if its final output misses the required contract. Inspect the trajectory and final output together.", limitation: "A replay alone does not prove safety or correctness" },
    proofPoints: ["Review the evaluator solution and final output contract.", "Compare tool actions with the final outcome to understand how it was reached."],
    workflow: [{ title: "Check the answer", text: "Review the evaluator solution and final output contract." }, { title: "Inspect the sequence", text: "Compare tool actions with the final outcome to understand how it was reached." }],
    relatedLinks: [
      { title: "How AgentClash scores agent trajectories", text: "Understand trajectory scoring and its dimensions.", href: "/blog/how-agentclash-scores-agent-trajectories" },
      { title: "GPT generations expression evaluator", text: "Read the reported expression evaluator comparison and caveats.", href: "/benchmarks/gpt-generations-expression-evaluator" },
    ],
  },
  "/agent-evaluation-framework": {
    editorial: { title: "What components should I compare?", example: "Compare a candidate using a defined workload, allowed tools, scoring checks and a selected baseline. Check each component before choosing a framework.", limitation: "A checklist does not establish parity with every other tool" },
    proofPoints: ["Check workload definitions, execution policy and scoring.", "Compare baseline selection and gate configuration in the CI guide."],
    workflow: [{ title: "Compare components", text: "Check workload definitions, execution policy and scoring." }, { title: "Review release controls", text: "Compare baseline selection and gate configuration in the CI guide." }],
    relatedLinks: [
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
      { title: "CI/CD agent gates", text: "Configure and interpret a CI gate.", href: "/docs/guides/ci-cd-agent-gates" },
    ],
  },
  "/ai-agent-testing": {
    editorial: { title: "How do deterministic checks, judges and regression cases fit together?", example: "Check that -7/2 returns -3 with a deterministic test, use a judge for explanation quality, and retain a failure as a regression case.", limitation: "Judges vary and tests only cover asserted behavior" },
    proofPoints: ["Use deterministic hidden tests for expression behavior and a judge for configured qualitative dimensions.", "Turn observed failures into regression cases and rerun them after changes."],
    workflow: [{ title: "Assert behavior", text: "Use deterministic hidden tests for expression behavior and a judge for configured qualitative dimensions." }, { title: "Retain failures", text: "Turn observed failures into regression cases and rerun them after changes." }],
    relatedLinks: [
      { title: "How AgentClash scores agent trajectories", text: "Understand trajectory scoring and its dimensions.", href: "/blog/how-agentclash-scores-agent-trajectories" },
      { title: "CI/CD agent gates", text: "Configure and interpret a CI gate.", href: "/docs/guides/ci-cd-agent-gates" },
    ],
  },
  "/agent-trajectory-evaluation": {
    editorial: {
      title: "Worked example: three correct answers, three different paths",
      example:
        "Our June 2026 report gave four GPT models the same Python task in the same sandbox: write an integer expression evaluator within ten iterations. GPT-5.4, GPT-5 and GPT-5.5 all produced correct code, so a correctness score alone calls it a tie. GPT-5.4 got there in 2 model calls and 8,134 tokens. GPT-5.5 took 4 calls and 17,693 tokens, then slipped on the required output format. GPT-4.1 used all ten iterations on repeated shell calls, spent 40,932 tokens and never submitted a valid solution.",
      limitation:
        "The report covers one task with one run per model, so it cannot rank the models in general. The pack scores tests, the output format and two LLM-judged dimensions. It has no tool-choice or recovery checks. The original replays are not attached, so you cannot inspect the individual steps.",
    },
    proofPoints: [
      "Final answer: check the output or artifact against what the task asked for.",
      "Trajectory: check the tool calls, their order and what the agent did after an error.",
      "Cost of the path: compare the tokens, tool calls and time each agent used.",
    ],
    workflow: [
      { title: "Declare the checks", text: "List tool-call assertions, behavioral signals, metrics and any LLM judges in a challenge pack." },
      { title: "Run in a sandbox", text: "Each agent works in a fresh sandbox. Its tool calls, results and errors are saved as ordered events." },
      { title: "Read the scorecard", text: "The checks feed scorecard dimensions such as correctness, behavior, latency and cost. You set the weights." },
      { title: "Open the replay", text: "Follow the tool calls to the first step that went wrong, then save that failure as a regression case." },
    ],
    relatedLinks: [
      { title: "Replay and scorecards", text: "How run events become a timeline and a score.", href: "/docs/concepts/replay-and-scorecards" },
      { title: "How AgentClash scores agent trajectories", text: "The four kinds of evidence behind a verdict: checks, metrics, behavioral signals and LLM judges.", href: "/blog/how-agentclash-scores-agent-trajectories" },
      { title: "GPT generations expression evaluator", text: "The full report behind the worked example, with its caveats.", href: "/benchmarks/gpt-generations-expression-evaluator" },
      { title: "AI agent evaluation tools compared", text: "Compare 14 tools on price, license, self-hosting, CI gates and tracing.", href: "/blog/top-ai-agent-evaluation-tools-2026" },
      { title: "Agent regression testing", text: "Schedule regression runs and gate pull requests.", href: "/platform/agent-regression-testing" },
      { title: "Agent replay", text: "Review a run's tool calls and results in order.", href: "/features/agent-replay" },
    ],
  },
  "/ci-cd-agent-evaluation": {
    editorial: { title: "How do I configure a gate and interpret failure?", example: "Select a workload, candidate, baseline and policy in the manifest. If the gate fails, inspect its output and run replay before deciding what to change.", limitation: "A stale or unsuitable baseline can make a gate failure misleading; thresholds and workload coverage also limit what the gate detects" },
    proofPoints: ["Pin a workload, candidate, baseline and policy in the gate configuration.", "Read gate output and review the run before deciding whether to refresh the baseline."],
    workflow: [{ title: "Configure a manifest", text: "Pin a workload, candidate, baseline and policy in the gate configuration." }, { title: "Investigate failure", text: "Read gate output and review the run before deciding whether to refresh the baseline." }],
    relatedLinks: [
      { title: "CI/CD agent gates", text: "Configure and interpret a CI gate.", href: "/docs/guides/ci-cd-agent-gates" },
      { title: "Dataset CI gates", text: "Set up gates for dataset workloads.", href: "/docs/guides/dataset-ci-gates" },
    ],
  },
  "/ai-agent-benchmark": {
    editorial: { title: "How should I compare agents on one workload?", example: "Expression evaluator uses identical shell/filesystem, no network and ten iterations.", limitation: "One task and one run per model cannot rank models generally" },
    proofPoints: ["Use the same task, shell and filesystem access, network policy and iteration budget for each candidate.", "Compare the reported score dimensions with the one-run sample limitation."],
    workflow: [{ title: "Hold conditions constant", text: "Use the same task, shell and filesystem access, network policy and iteration budget for each candidate." }, { title: "Read the report", text: "Compare the reported score dimensions with the one-run sample limitation." }],
    relatedLinks: [
      { title: "Benchmark reports", text: "Explore published results and methodology.", href: "/benchmarks" },
      { title: "Reliability benchmark", text: "Measure pass rates over repeated runs and gate regressions.", href: "/agent-reliability-benchmark" },
      { title: "GPT generations expression evaluator", text: "Read the reported expression evaluator comparison and caveats.", href: "/benchmarks/gpt-generations-expression-evaluator" },
      { title: "Methodology", text: "Learn how to design and interpret a comparison.", href: "/benchmarks/methodology" },
    ],
  },
  "/agent-reliability-benchmark": {
    editorial: { title: "How can repetitions expose inconsistent outcomes?", example: "Repeat a pinned task and count passes, rather than infer reliability from one outcome.", limitation: "The public expression report is n=1 per model and cannot estimate a pass rate" },
    proofPoints: ["Fix the workload and evaluation configuration before repetitions.", "Run multiple repetitions and report passes and sample size rather than relying on one result."],
    workflow: [{ title: "Pin a task", text: "Fix the workload and evaluation configuration before repetitions." }, { title: "Count outcomes", text: "Run multiple repetitions and report passes and sample size rather than relying on one result." }],
    relatedLinks: [
      { title: "Benchmark reports", text: "Explore published results and methodology.", href: "/benchmarks" },
      { title: "Benchmark your own tasks", text: "Compare agents under the same workload and constraints.", href: "/ai-agent-benchmark" },
      { title: "Pass@k reliability for enterprise teams", text: "Explore repeated trials and reliability.", href: "/blog/pass-k-reliability-enterprise-teams" },
      { title: "Methodology", text: "Learn how to design and interpret a comparison.", href: "/benchmarks/methodology" },
    ],
  },
  "/use-cases/coding-agent-evaluation": {
    answer: {
      title: "How do you compare coding agents?",
      paragraphs: [
        "Give every coding agent the same repository commit, the same task, the same tools and the same budget. Run each one in a fresh sandbox, then score the patch with tests the agent could not edit. Repeat the run several times and compare how often each agent passes every attempt (pass^k), then cost and time.",
        "Read the replay before you pick a winner. Two agents can both pass the tests while one rewrites half the module, so the score tells you who finished and the replay tells you how.",
      ],
    },
    checklist: {
      title: "Coding agent comparison checklist",
      description:
        "Hold each of these constant across agents. If one differs, you are measuring the setup and not the agent.",
      rows: [
        {
          check: "Same repo",
          rule: "Pin one commit, its dependencies and the test command. A moving branch gives each agent a different job.",
          agentclash: "An agent harness takes a repository URL and a base branch. Point it at a branch that does not move during the comparison.",
          doc: { label: "Agent harnesses", href: "/docs/guides/agent-harnesses" },
        },
        {
          check: "Same task",
          rule: "Use one written prompt with explicit acceptance checks. Do not reword it for a favorite agent.",
          agentclash: "The task lives in a versioned challenge pack or a private harness suite, and every agent in the comparison gets that version.",
          doc: { label: "Write a challenge pack", href: "/docs/guides/write-a-challenge-pack" },
        },
        {
          check: "Same tools",
          rule: "Allow the same shell, file and network access. An agent with internet access can look up a fix the others have to write.",
          agentclash: "The pack's tool policy sets the allowed tool kinds and shell access, and its sandbox settings turn network access on or off.",
          doc: { label: "Tools and policy", href: "/docs/challenge-packs/tools-primitives-and-policy" },
        },
        {
          check: "Same budget",
          rule: "Cap wall-clock time, tokens and cost at the same values. Report the agents that ran out.",
          agentclash: "The runtime profile caps iterations, tool calls, step time and run time. Give every deployment the same profile, then compare the tokens and cost on the scorecards.",
          doc: { label: "Runtime resources", href: "/docs/guides/configure-runtime-resources" },
        },
        {
          check: "Fresh sandbox",
          rule: "Start every attempt from a clean environment so one run cannot leave files or caches for the next.",
          agentclash: "Each agent runs in its own sandbox: E2B microVMs on the hosted service, or Docker and Kubernetes when you self-host.",
          doc: { label: "Sandbox and E2B", href: "/docs/challenge-packs/sandbox-and-e2b" },
        },
        {
          check: "Tests the agent cannot edit",
          rule: "Run acceptance tests after the agent stops. Check that the original tests still exist, because deleting a failing test also turns a build green.",
          agentclash: "Validators run after the agent exits. They can execute code, check files and assert which tools were called.",
          doc: { label: "Evaluation spec", href: "/docs/challenge-packs/evaluation-spec-reference" },
        },
        {
          check: "Replay",
          rule: "Keep the diff, the tool calls and the test output for every attempt, including the failures.",
          agentclash: "Each agent gets a replay timeline and a scorecard, so a reviewer can find the step where the run went wrong.",
          doc: { label: "Replay and scorecards", href: "/docs/concepts/replay-and-scorecards" },
        },
        {
          check: "pass^k",
          rule: "Run each agent k times and count how often all k attempts pass. An agent with an independent 90% pass rate passes three in a row about 73% of the time.",
          agentclash: "Harness suite rankings report pass@k and pass^k for the k you choose.",
          doc: { label: "pass@k vs pass^k", href: "/blog/pass-at-k-vs-pass-power-k" },
        },
      ],
    },
    editorial: {
      title: "What does a same-task comparison look like?",
      example:
        "Our June 2026 report gave four GPT models the same Python task: write an integer expression evaluator in the same sandbox, with a shell, a filesystem, no network and ten iterations. Three models passed the hidden tests. GPT-5.4 needed two model calls and about 8K tokens. GPT-4.1 used all ten iterations and never submitted a valid solution.",
      limitation:
        "That report ran each model once on one task. It shows how to read a comparison, and it cannot rank the models in general.",
    },
    proofPoints: [
      "The patch fixes the bug, and the hidden acceptance tests pass.",
      "The original tests are still there and unchanged.",
      "The diff stays inside the files the task needed.",
      "Tool calls follow the policy, with no blocked commands or network attempts.",
      "Cost and time stay inside the budget across repeated runs.",
      "The final output matches the format your pipeline expects.",
    ],
    workflow: [
      { title: "Pick a real task", text: "Start with a bug your team already fixed. You know the right answer, and the fix came with a test." },
      { title: "Pin the conditions", text: "Freeze the commit, prompt, tool policy and budget in a pack or a harness suite before anyone runs." },
      { title: "Run every agent k times", text: "Use fresh sandboxes and the same k for each agent. Three attempts is a practical start for a shortlist." },
      { title: "Read, decide, gate", text: "Compare pass^k first, then cost. Read the failed replays, save the winner as the baseline and gate pull requests against it." },
    ],
    relatedLinks: [
      { title: "Checklist for private repos", text: "Prepare fixtures, secrets and policies for a coding agent eval on your own code.", href: "/blog/evaluating-coding-agents-private-repos-checklist" },
      { title: "Coding agent benchmark, June 2026", text: "See the setup, scoreboard and caveats behind the four-model comparison.", href: "/blog/coding-agent-benchmark-june-2026" },
      { title: "GPT generations expression evaluator", text: "Read the reported expression evaluator comparison and caveats.", href: "/benchmarks/gpt-generations-expression-evaluator" },
      { title: "AI agent evaluation tools compared", text: "Compare 14 tools on price, license, self-hosting, CI gates and tracing.", href: "/blog/top-ai-agent-evaluation-tools-2026" },
      { title: "Agent harnesses", text: "Run Codex, Claude, Hermes or OpenClaw on repository tasks and rank them.", href: "/docs/guides/agent-harnesses" },
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
    ],
  },
  "/use-cases/research-agent-evaluation": {
    editorial: { title: "How might I check research work?", example: "Inspect deep-research-analyst.yaml for its task and evaluation configuration.", limitation: "Fixture performance does not establish factual accuracy on unseen sources" },
    proofPoints: ["Read the deep research analyst task and evaluation configuration.", "Check the fixture's criteria and verify claims against sources appropriate to the task."],
    workflow: [{ title: "Inspect the research pack", text: "Read the deep research analyst task and evaluation configuration." }, { title: "Review the output", text: "Check the fixture's criteria and verify claims against sources appropriate to the task." }],
    relatedLinks: [
      { title: "Deep research analyst pack", text: "Inspect the research task and evaluation configuration in the example pack.", href: "https://github.com/agentclash/agentclash/blob/main/examples/challenge-packs/deep-research-analyst.yaml" },
      { title: "AI agent evaluation tools compared", text: "Compare 14 tools on price, license, self-hosting, CI gates and tracing.", href: "/blog/top-ai-agent-evaluation-tools-2026" },
      { title: "Evaluation spec reference", text: "Review available evaluation configuration.", href: "/docs/challenge-packs/evaluation-spec-reference" },
    ],
  },
  "/use-cases/support-agent-evaluation": {
    editorial: { title: "How can a support conversation be exercised?", example: "The multi-turn-refund-recovery.yaml pack provides a multi-turn refund scenario.", limitation: "A simulated refund does not measure real customer outcomes" },
    proofPoints: ["Resolution correctness: check whether the outcome solves the ticket.", "Policy adherence: check required actions and prohibited exceptions.", "Tool use: review tool selection, arguments and actions taken.", "Escalation: check whether the agent hands off when required.", "Knowledge-base groundedness: compare claims with the applicable source and flag unsupported answers."],
    workflow: [{ title: "Model a conversation", text: "Use the multi-turn refund recovery scenario to define the exchange." }, { title: "Check the response", text: "Inspect how the agent handles the simulated refund and its configured evaluation." }],
    relatedLinks: [
      { title: "Multi-turn refund recovery pack", text: "Inspect the multi-turn refund scenario and its evaluation setup.", href: "https://github.com/agentclash/agentclash/blob/main/examples/challenge-packs/multi-turn-refund-recovery.yaml" },
      { title: "AI agent evaluation tools compared", text: "Compare 14 tools on price, license, self-hosting, CI gates and tracing.", href: "/blog/top-ai-agent-evaluation-tools-2026" },
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
    ],
  },
  "/industries/banking": {
    editorial: { title: "How might a bank test a financial assistant?", example: "Hypothetical policy-bound refund or sensitive-data scenario adapted from multi-turn-refund-recovery.yaml and secret-hygiene-env.yaml.", limitation: "This scenario is illustrative; it does not evidence a customer deployment, regulatory approval or compliance result." },
    proofPoints: ["Adapt a refund or secret-hygiene example to a hypothetical financial assistant.", "Define explicit checks for sensitive data and the expected response."],
    workflow: [{ title: "Design a scenario", text: "Adapt a refund or secret-hygiene example to a hypothetical financial assistant." }, { title: "Check policy boundaries", text: "Define explicit checks for sensitive data and the expected response." }],
    relatedLinks: [
      { title: "Multi-turn refund recovery pack", text: "Inspect the refund scenario adapted by the banking example.", href: "https://github.com/agentclash/agentclash/blob/main/examples/challenge-packs/multi-turn-refund-recovery.yaml" },
      { title: "Secret hygiene pack", text: "Inspect the sensitive-data scenario adapted by the banking example.", href: "https://github.com/agentclash/agentclash/blob/main/examples/challenge-packs/secret-hygiene-env.yaml" },
      { title: "Security evaluation", text: "Design security evaluation scenarios.", href: "/docs/guides/security-evaluation" },
    ],
  },
  "/industries/insurance": {
    editorial: { title: "How might an insurer test a claims assistant?", example: "Hypothetical claim triage with a required artifact, using pack authoring as the fixture pattern.", limitation: "No insurance-specific pack or compliance result is claimed" },
    proofPoints: ["Describe a hypothetical claim triage task and a required output artifact.", "Encode expected fields and failure conditions in a challenge pack."],
    workflow: [{ title: "Define a claims fixture", text: "Describe a hypothetical claim triage task and a required output artifact." }, { title: "Specify checks", text: "Encode expected fields and failure conditions in a challenge pack." }],
    relatedLinks: [
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
    ],
  },
  "/industries/government": {
    editorial: { title: "How might a public-service team test an assistant?", example: "Hypothetical service-request fixture with bounded tools and a checked response.", limitation: "No government deployment, certification or legal compliance is implied" },
    proofPoints: ["Define a hypothetical service request with a limited tool policy.", "Specify the expected response and review the sandbox configuration."],
    workflow: [{ title: "Bound the tools", text: "Define a hypothetical service request with a limited tool policy." }, { title: "Check the response", text: "Specify the expected response and review the sandbox configuration." }],
    relatedLinks: [
      { title: "Sandbox and E2B", text: "Review sandbox configuration and limits.", href: "/docs/challenge-packs/sandbox-and-e2b" },
    ],
  },
  "/glossary/agent-evaluation": {
    editorial: { title: "What is an agent evaluation?", example: "A task with an agent run and checks, such as the expression evaluator.", limitation: "Its scope depends on task and scoring choices" },
    proofPoints: ["An evaluation starts with a task and an agent run.", "Specify how the expression evaluator's output will be assessed."],
    workflow: [{ title: "Define a task", text: "An evaluation starts with a task and an agent run." }, { title: "Add checks", text: "Specify how the expression evaluator's output will be assessed." }],
    relatedLinks: [
      { title: "Agent evals", text: "Start with an agent evaluation.", href: "/agent-evals" },
      { title: "Evaluation spec reference", text: "Review available evaluation configuration.", href: "/docs/challenge-packs/evaluation-spec-reference" },
    ],
  },
  "/glossary/challenge-pack": {
    editorial: { title: "What is a challenge pack?", example: "Inspect the expression evaluator YAML workload and scoring setup.", limitation: "A pack is a defined scenario, not a guarantee of general performance" },
    proofPoints: ["Inspect the expression evaluator task, tools and scoring setup.", "Use the pack as a defined workload and inspect its evaluation evidence."],
    workflow: [{ title: "Read the YAML", text: "Inspect the expression evaluator task, tools and scoring setup." }, { title: "Run the scenario", text: "Use the pack as a defined workload and inspect its evaluation evidence." }],
    relatedLinks: [
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
    ],
  },
  "/glossary/release-gate": {
    editorial: { title: "What is a release gate?", example: "Compare a candidate against a selected baseline and configured threshold in the CI manifest.", limitation: "Gate quality depends on chosen workload and thresholds" },
    proofPoints: ["Choose a reference run and workload in the CI manifest.", "Compare the candidate against the configured gate and inspect failures."],
    workflow: [{ title: "Select a baseline", text: "Choose a reference run and workload in the CI manifest." }, { title: "Apply thresholds", text: "Compare the candidate against the configured gate and inspect failures." }],
    relatedLinks: [
      { title: "CI/CD agent gates", text: "Configure and interpret a CI gate.", href: "/docs/guides/ci-cd-agent-gates" },
    ],
  },
  "/features/agent-scorecards": {
    editorial: { title: "What goes into and comes out of a scorecard?", example: "Expression evaluator shows correctness, reliability and normalized token-efficiency scores.", limitation: "Dimensions and aggregation are workload-specific" },
    proofPoints: ["The expression evaluator produces a scored run under its evaluation configuration.", "Compare correctness, reliability and normalized token efficiency with the report's caveats."],
    workflow: [{ title: "Provide a run", text: "The expression evaluator produces a scored run under its evaluation configuration." }, { title: "Read the scorecard", text: "Compare correctness, reliability and normalized token efficiency with the report's caveats." }],
    relatedLinks: [
      { title: "GPT generations expression evaluator", text: "Read the reported expression evaluator comparison and caveats.", href: "/benchmarks/gpt-generations-expression-evaluator" },
    ],
  },
  "/features/agent-replay": {
    editorial: { title: "What can a reviewer inspect?", example: "Use a run trajectory to investigate tool actions and contract failure.", limitation: "The current benchmark does not attach public replay artifacts." },
    proofPoints: ["Review tool actions and observations in a run.", "Compare the final artifact or contract with the task requirements."],
    workflow: [{ title: "Inspect the trajectory", text: "Review tool actions and observations in a run." }, { title: "Investigate the outcome", text: "Compare the final artifact or contract with the task requirements." }],
    relatedLinks: [
      { title: "Agent trajectory evaluation", text: "See what to check at each step and tool call while you read a replay.", href: "/agent-trajectory-evaluation" },
      { title: "CI/CD agent gates", text: "Configure and interpret a CI gate.", href: "/docs/guides/ci-cd-agent-gates" },
    ],
  },
  "/features/challenge-packs": {
    editorial: { title: "What does a pack accept and produce?", example: "Task, tools, execution policy and scoring in expr-eval-arena.yaml; resulting run supplies evaluation evidence.", limitation: "Exact fields and supported execution options depend on the parser" },
    proofPoints: ["Define the task, tools, execution policy and scoring in the pack.", "Run the workload and inspect the resulting evaluation evidence."],
    workflow: [{ title: "Author the inputs", text: "Define the task, tools, execution policy and scoring in the pack." }, { title: "Review the output", text: "Run the workload and inspect the resulting evaluation evidence." }],
    relatedLinks: [
      { title: "Write a challenge pack", text: "Author and validate a challenge pack.", href: "/docs/guides/write-a-challenge-pack" },
      { title: "Evaluation spec reference", text: "Review available evaluation configuration.", href: "/docs/challenge-packs/evaluation-spec-reference" },
    ],
  },
  "/synthetic-data-generation-agents": {
    editorial: { title: "When should I generate examples for eval or training?", example: "The synthetic guide contrasts Fast Self-Instruct and Agentic Self-Instruct, with DataSmith for training export.", limitation: "Generated rows need review and are not automatically representative" },
    proofPoints: ["Compare Fast Self-Instruct and Agentic Self-Instruct for your seeds.", "Review generated examples; use DataSmith when training export is the goal."],
    workflow: [{ title: "Choose a strategy", text: "Compare Fast Self-Instruct and Agentic Self-Instruct for your seeds." }, { title: "Review the candidates", text: "Review generated examples; use DataSmith when training export is the goal." }],
    relatedLinks: [
      { title: "Synthetic dataset generation", text: "Compare generation strategies and acceptance controls.", href: "/docs/guides/synthetic-dataset-generation" },
    ],
  },
  "/agentic-self-instruct": {
    editorial: { title: "How does weak/strong filtering work?", example: "Challenger proposes, solvers attempt, and policy filters based on scores; see the acceptance controls in the guide.", limitation: "Solver/judge selection and thresholds shape accepted rows" },
    proofPoints: ["A challenger proposes cases; weak and strong solvers attempt them.", "Set thresholds and inspect accepted and rejected candidates."],
    workflow: [{ title: "Propose and solve", text: "A challenger proposes cases; weak and strong solvers attempt them." }, { title: "Apply acceptance controls", text: "Set thresholds and inspect accepted and rejected candidates." }],
    relatedLinks: [
      { title: "Synthetic dataset generation", text: "Compare generation strategies and acceptance controls.", href: "/docs/guides/synthetic-dataset-generation" },
    ],
  },
  "/trace-to-dataset": {
    editorial: { title: "How can a trace become an eval candidate?", example: "Use OTel trace import as described in dataset/trace documentation, review and pin resulting cases.", limitation: "Trace content can contain sensitive data and does not automatically provide ground truth" },
    proofPoints: ["Use the documented OpenTelemetry trace import to create dataset candidates.", "Remove sensitive content, establish expected outcomes and pin useful cases."],
    workflow: [{ title: "Import a trace", text: "Use the documented OpenTelemetry trace import to create dataset candidates." }, { title: "Review and pin", text: "Remove sensitive content, establish expected outcomes and pin useful cases." }],
    relatedLinks: [
      { title: "Datasets overview", text: "Learn about dataset creation and trace imports.", href: "/docs/guides/datasets-overview" },
      { title: "Tools network and secrets", text: "Review tool, network and secret configuration.", href: "/docs/concepts/tools-network-and-secrets" },
    ],
  },
  "/features/synthetic-dataset-generation": {
    editorial: { title: "What are the inputs and outputs of a generation job?", example: "Seed dataset and selected strategy produce accepted/rejected candidates for review.", limitation: "Generation is not a substitute for curated coverage" },
    proofPoints: ["Choose a seed dataset and generation strategy.", "Inspect accepted and rejected candidates before adding cases to coverage."],
    workflow: [{ title: "Select inputs", text: "Choose a seed dataset and generation strategy." }, { title: "Review outputs", text: "Inspect accepted and rejected candidates before adding cases to coverage." }],
    relatedLinks: [
      { title: "Synthetic dataset generation", text: "Compare generation strategies and acceptance controls.", href: "/docs/guides/synthetic-dataset-generation" },
    ],
  },
  "/glossary/agentic-self-instruct": {
    editorial: { title: "What does the term mean?", example: "A challenger, weak and strong solvers, and a judge filter proposed examples.", limitation: "Passing a configured filter is not evidence of downstream improvement" },
    proofPoints: ["A challenger proposes an example for weak and strong solvers.", "A judge and configured thresholds determine whether the example is accepted."],
    workflow: [{ title: "Generate a candidate", text: "A challenger proposes an example for weak and strong solvers." }, { title: "Filter the result", text: "A judge and configured thresholds determine whether the example is accepted." }],
    relatedLinks: [
      { title: "Synthetic dataset generation", text: "Compare generation strategies and acceptance controls.", href: "/docs/guides/synthetic-dataset-generation" },
      { title: "Agentic Self-Instruct", text: "Explore the challenger and solver workflow.", href: "/agentic-self-instruct" },
    ],
  },
};
