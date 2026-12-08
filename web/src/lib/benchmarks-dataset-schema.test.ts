import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  benchmarkMeasuredVariables,
  benchmarkReportSchema,
} from "@/components/marketing/json-ld";
import { getReportBySlug } from "./benchmarks";
import { benchmarkResultsTable, resolvePublicContent } from "./public-content";

const COST =
  "Token efficiency score (higher means fewer tokens; not a dollar cost)";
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

  it("serves exactly the measured columns in the advertised Markdown download", () => {
    const report = getReportBySlug("gpt-generations-expression-evaluator");
    const dataset = datasetOf(report!);
    const [download] = dataset.distribution as Array<{ contentUrl: string }>;
    const path = new URL(download.contentUrl).pathname.replace(/^\/md/, "");
    const descriptor = resolvePublicContent(path);
    expect(descriptor).not.toBeNull();
    const markdown = descriptor!.renderMarkdown("https://www.agentclash.dev");
    expect(markdown).toContain(
      "| Rank | Model | Provider | Composite | Correctness | Reliability | Token efficiency |\n| --- | --- | --- | --- | --- | --- | --- |",
    );
    expect(markdown).toContain("| 1 | GPT-5.4 | OpenAI | 100% | 100% | 100% | 100% |");
    expect(markdown).toContain("| 4 | GPT-4.1 | OpenAI | 0% | 0% | 0% | 20% |");
    // The report makes no dollar claims and has no latency numbers, so the
    // export must not advertise those columns or call the score "cost".
    expect(markdown).not.toMatch(/\| Latency \|/);
    expect(markdown).not.toContain("Cost per correct");
    expect(markdown).not.toContain("Cost efficiency");
    expect(dataset.variableMeasured).not.toContain("Latency");
    expect(dataset.variableMeasured).not.toContain("Cost per correct answer");
  });

  it("never describes the token efficiency score as money", () => {
    const report = getReportBySlug("gpt-generations-expression-evaluator");
    const measures = datasetOf(report!).variableMeasured as string[];
    const tokenMeasure = measures.find((name) => name.startsWith("Token efficiency"));
    expect(tokenMeasure).toBe(COST);
    expect(tokenMeasure).not.toMatch(/cheap/i);
    expect(tokenMeasure).toContain("not a dollar cost");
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
    expect(lines.slice(0, 2)).toEqual([
      "| Rank | Model | Provider | Latency | Cost per correct (USD) |",
      "| --- | --- | --- | --- | --- |",
    ]);
    expect(lines.slice(2)).toEqual([
      "| 1 | M | N/A | 50% | $0.0042 |",
      "| 1 | M | N/A | 50% | $0.14 |",
      "| 1 | M | N/A | 50% | $0.01 |",
      "| 1 | M | N/A | 50% | $0.00 |",
      "| 1 | M | N/A | 50% | N/A |",
    ]);
  });

  it("prints every column, in fixed order, when every metric is reported", () => {
    const lines = benchmarkResultsTable([
      {
        rank: 1,
        model: "M",
        provider: "P",
        winner: true,
        composite: 0.9,
        correctness: 1,
        reliability: 0.5,
        latency: 0.25,
        cost: 0.1,
        costPerCorrectUsd: 1.5,
      },
      {
        rank: 2,
        model: "N",
        provider: "P",
        winner: false,
        composite: null,
        correctness: null,
        reliability: null,
        latency: null,
        cost: null,
        costPerCorrectUsd: null,
      },
    ]);
    expect(lines).toEqual([
      "| Rank | Model | Provider | Composite | Correctness | Reliability | Latency | Token efficiency | Cost per correct (USD) |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | M | P | 90% | 100% | 50% | 25% | 10% | $1.50 |",
      "| 2 | N | P | N/A | N/A | N/A | N/A | N/A | N/A |",
    ]);
    expect(benchmarkResultsTable([])).toEqual([
      "| Rank | Model | Provider |",
      "| --- | --- | --- |",
    ]);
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

  it("property: the Markdown table has a column for each Dataset measure and no others", () => {
    const score = fc.oneof(fc.constant(null), fc.double({ min: 0, max: 1, noNaN: true }));
    const row = fc.record({
      composite: score,
      correctness: score,
      reliability: score,
      latency: score,
      cost: score,
      costPerCorrectUsd: score,
    });
    fc.assert(
      fc.property(fc.array(row, { maxLength: 5 }), (scores) => {
        const rows = scores.map((s, index) => ({
          ...s,
          rank: index + 1,
          model: `M${index}`,
          provider: "P",
          winner: index === 0,
        }));
        const [header, divider, ...body] = benchmarkResultsTable(rows);
        const measured = benchmarkMeasuredVariables(rows);
        const columnCount = header.split(" | ").length;
        expect(columnCount).toBe(3 + measured.length);
        expect(divider.split(" | ").length).toBe(columnCount);
        for (const line of body) {
          expect(line.split(" | ").length).toBe(columnCount);
        }
        expect(body).toHaveLength(rows.length);
      }),
    );
  });
});
