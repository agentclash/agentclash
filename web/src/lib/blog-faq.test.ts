import { describe, expect, it } from "vitest";
import { getPostBySlug } from "./blog";
import { extractBlogFaq } from "./blog-faq";
import { TOOL_COMPARISON } from "./tool-comparison";

describe("extractBlogFaq", () => {
  it("reads questions from the quick answers and the FAQ, and nothing in between", () => {
    const content = [
      "## Quick answers",
      "### First?",
      "One [link](/compare).",
      "## Body",
      "### Not a question",
      "Text.",
      "## FAQ",
      "### Second?",
      "Two.",
    ].join("\n\n");
    expect(extractBlogFaq(content)).toEqual([
      { question: "First?", answer: "One link." },
      { question: "Second?", answer: "Two." },
    ]);
  });

  it("answers questions near the top of the evaluation tools guide without repeating one", () => {
    const { content } = getPostBySlug("top-ai-agent-evaluation-tools-2026")!;
    const faq = extractBlogFaq(content);
    const questions = faq.map((item) => item.question);
    expect(questions[0]).toBe("Which AI agent evaluation tool should I use?");
    expect(new Set(questions).size).toBe(questions.length);
    expect(content.indexOf("## Quick answers")).toBeLessThan(content.indexOf("| Tool |"));
    expect(content).toContain("| Type of tool | What you gain | What you give up |");
    expect(content).toContain(`](${TOOL_COMPARISON.path})`);
  });
});
