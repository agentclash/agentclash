import { fromMarkdown } from "mdast-util-from-markdown";

type MarkdownNode = ReturnType<typeof fromMarkdown>["children"][number];

function readableText(node: MarkdownNode): string {
  if ("children" in node) {
    const inline = ["paragraph", "heading", "link", "linkReference", "emphasis", "strong"].includes(node.type);
    return node.children.map(readableText).join(inline ? "" : " ");
  }
  if (node.type === "break") return " ";
  if ("alt" in node) return node.alt ?? "";
  return "value" in node && node.type !== "html" ? node.value : "";
}

// Level-two headings whose level-three questions go into the FAQ schema. A post
// can answer a few questions near the top and keep the rest at the end.
const FAQ_HEADINGS = new Set(["FAQ", "Quick answers"]);

export function extractBlogFaq(content: string) {
  const entries: { question: string; answer: string }[] = [];
  let inFaq = false;
  let current: (typeof entries)[number] | undefined;

  for (const node of fromMarkdown(content).children) {
    if (node.type === "heading" && node.depth <= 2) {
      inFaq = node.depth === 2 && FAQ_HEADINGS.has(readableText(node).trim());
      current = undefined;
    } else if (inFaq && node.type === "heading" && node.depth === 3) {
      current = { question: readableText(node), answer: "" };
      entries.push(current);
    } else if (current) {
      current.answer = [current.answer, readableText(node)].join(" ").trim();
    }
  }

  return entries.filter(({ question, answer }) => question && answer);
}
