import { describe, expect, it } from "vitest";
import { HOME_FAQ } from "./home-faq";

describe("HOME_FAQ", () => {
  it("provides several non-empty, answer-shaped Q&A entries", () => {
    expect(HOME_FAQ.length).toBeGreaterThanOrEqual(5);
    for (const entry of HOME_FAQ) {
      expect(entry.question.trim().length).toBeGreaterThan(0);
      expect(entry.question.trim().endsWith("?")).toBe(true);
      expect(entry.answer.trim().length).toBeGreaterThan(40);
    }
  });

  it("covers how AgentClash differs from observability platforms", () => {
    const joined = HOME_FAQ.map((entry) => entry.question).join(" ");
    expect(joined).toContain("What is AgentClash?");
    expect(joined).toContain("LangSmith or Braintrust");
  });

  it("does not call LangSmith or Braintrust prompt-evaluation tools", () => {
    const joined = HOME_FAQ.map((entry) => `${entry.question} ${entry.answer}`)
      .join(" ")
      .toLowerCase();
    expect(joined).not.toMatch(/prompt[- ]eval(uation)?[- ](tool|platform)/);
  });
});
