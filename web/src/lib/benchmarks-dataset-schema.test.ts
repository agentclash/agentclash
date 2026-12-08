import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  benchmarkMeasuredVariables,
  benchmarkReportSchema,
} from "@/components/marketing/json-ld";
import { getReportBySlug } from "./benchmarks";
import { benchmarkResultsTable, resolvePublicContent } from "./public-content";

const COST = "Cost efficiency score (higher means cheaper)";
const ALL_MEASURES = [
  "Composite score",
  "Correctness",
  "Reliability",
  "Latency",
  COST,
  "Cost per correct answer",
];
const SCORE_KEYS = [
  "composite",
  "correctness",
  "reliability",
  "latency",
  "cost",
  "costPerCorrectUsd",
] as const;

type SchemaInput = Parameters<typeof benchmarkReportSchema>[0];

function datasetOf(report: SchemaInput): Record<string, unknown> {
  const dataset = benchmarkReportSchema(report).find(
    (schema) => schema["@type"] === "Dataset",
  );
  expect(dataset).toBeDefined();
  return dataset as Record<string, unknown>;
}

const BASE = {
  slug: "gpt-race",
  title: "GPT race",
  description: "desc",
  date: "2026-06-07",
  author: "AgentClash",
  verdict: "GPT-5.4 won.",
};

describe("benchmark Dataset structured data", () => {
  it("lists only the measures the scoreboard actually reports", () => {
    const dataset = datasetOf({
      ...BASE,
      results: [
        { model: "A", provider: "OpenAI", composite: 1, correctness: 0, reliability: null, latency: null, cost: 0.2, costPerCorrectUsd: null },
        { model: "B", provider: "OpenAI", composite: null, correctness: null, reliability: 0, latency: null, cost: null, costPerCorrectUsd: null },
      ],
    });
    expect(dataset.variableMeasured).toEqual([
      "Composite score",
      "Correctness",
      "Reliability",
      COST,
    ]);
  });

  it("emits breadcrumb, article and Dataset nodes for the report URL", () => {
    const schemas = benchmarkReportSchema({
      ...BASE,
      verdict: "",
      dateModified: "2026-10-28",
      results: [{ model: "GPT-5.4", provider: "OpenAI", composite: 1 }],
    });
    expect(schemas).toHaveLength(3);
    expect(schemas[0]).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [
        { name: "Home", item: "https://www.agentclash.dev/" },
        { name: "Benchmarks", item: "https://www.agentclash.dev/benchmarks" },
        { name: "GPT race", item: "https://www.agentclash.dev/benchmarks/gpt-race" },
      ],
    });
    expect(schemas[1]).toMatchObject({
      headline: "GPT race",
      url: "https://www.agentclash.dev/benchmarks/gpt-race",
    });
    expect(schemas[2]).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "GPT race",
      description: "desc",
      url: "https://www.agentclash.dev/benchmarks/gpt-race",
      datePublished: "2026-06-07",
      dateModified: "2026-10-28",
      keywords: [
        "AI agent benchmark",
        "LLM agent evaluation",
        "same-task model comparison",
        "GPT-5.4",
      ],
    });
    expect(datasetOf({ ...BASE, results: [] }).description).toBe("GPT-5.4 won.");
  });

  it("includes every measure, in fixed order, when all are reported", () => {
    expect(
      benchmarkMeasuredVariables([
        { model: "A", provider: "x", costPerCorrectUsd: 0.4, cost: 1, latency: 2, reliability: 1, correctness: 1, composite: 1 },
      ]),
    ).toEqual(ALL_MEASURES);
  });

  it("detects a measure reported only by a later row", () => {
    expect(
      benchmarkMeasuredVariables([
        { model: "A", provider: "x", latency: null },
        { model: "B", provider: "x", latency: 0 },
      ]),
    ).toEqual(["Latency"]);
  });

  it("ignores rows without scores and non-finite values", () => {
    expect(benchmarkMeasuredVariables([])).toEqual([]);
    expect(
      benchmarkMeasuredVariables([
        { model: "A", provider: "x" },
        { model: "B", provider: "x", composite: Number.NaN, latency: Number.POSITIVE_INFINITY, cost: null },
      ]),
    ).toEqual([]);
  });

  it("describes the published GPT generations report without unreported metrics", () => {
    const report = getReportBySlug("gpt-generations-expression-evaluator");
    expect(report).not.toBeNull();
    const dataset = datasetOf(report!);
    expect(dataset.variableMeasured).toEqual([
      "Composite score",
      "Correctness",
      "Reliability",
      COST,
    ]);
    expect(dataset.isAccessibleForFree).toBe(true);
    expect(dataset.distribution).toEqual([
      {
        "@type": "DataDownload",
        encodingFormat: "text/markdown",
        contentUrl:
          "https://www.agentclash.dev/md/benchmarks/gpt-generations-expression-evaluator",
      },
    ]);
  });

  it("serves every measured column in the advertised Markdown download", () => {
    const report = getReportBySlug("gpt-generations-expression-evaluator");
    const dataset = datasetOf(report!);
    const [download] = dataset.distribution as Array<{ contentUrl: string }>;
    const path = new URL(download.contentUrl).pathname.replace(/^\/md/, "");
    const descriptor = resolvePublicContent(path);
    expect(descriptor).not.toBeNull();
    const markdown = descriptor!.renderMarkdown("https://www.agentclash.dev");
    expect(markdown).toContain(
      "| Rank | Model | Provider | Composite | Correctness | Reliability | Latency | Cost efficiency | Cost per correct (USD) |",
    );
    expect(markdown).toContain(
      "| 1 | GPT-5.4 | OpenAI | 100% | 100% | 100% | N/A | 100% | N/A |",
    );
    expect(markdown).toContain(
      "| 4 | GPT-4.1 | OpenAI | 0% | 0% | 0% | N/A | 20% | N/A |",
    );
  });

  it("formats cost per correct answer in dollars, keeping sub-cent values", () => {
    const row = {
      rank: 1,
      model: "M",
      provider: "",
      winner: true,
      composite: null,
      correctness: null,
      reliability: null,
      latency: 0.5,
      cost: null,
    };
    const lines = benchmarkResultsTable([
      { ...row, costPerCorrectUsd: 0.0042 },
      { ...row, costPerCorrectUsd: 0.14 },
      { ...row, costPerCorrectUsd: 0.01 },
      { ...row, costPerCorrectUsd: 0 },
      { ...row, costPerCorrectUsd: null },
    ]);
    expect(lines.slice(2)).toEqual([
      "| 1 | M | N/A | N/A | N/A | N/A | 50% | N/A | $0.0042 |",
      "| 1 | M | N/A | N/A | N/A | N/A | 50% | N/A | $0.14 |",
      "| 1 | M | N/A | N/A | N/A | N/A | 50% | N/A | $0.01 |",
      "| 1 | M | N/A | N/A | N/A | N/A | 50% | N/A | $0.00 |",
      "| 1 | M | N/A | N/A | N/A | N/A | 50% | N/A | N/A |",
    ]);
    expect(lines[1]).toBe("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  });

  it("property: a measure is listed iff some row has a finite number for it", () => {
    const score = fc.oneof(
      fc.constant(null),
      fc.constant(undefined),
      fc.double(),
    );
    const row = fc.record({
      model: fc.string(),
      provider: fc.string(),
      composite: score,
      correctness: score,
      reliability: score,
      latency: score,
      cost: score,
      costPerCorrectUsd: score,
    });
    fc.assert(
      fc.property(fc.array(row, { maxLength: 6 }), (rows) => {
        const expected = SCORE_KEYS.map((key, index) => ({
          key,
          name: ALL_MEASURES[index],
        }))
          .filter(({ key }) =>
            rows.some((r) => {
              const value = r[key];
              return typeof value === "number" && Number.isFinite(value);
            }),
          )
          .map(({ name }) => name);
        expect(benchmarkMeasuredVariables(rows)).toEqual(expected);
      }),
    );
  });
});
