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

export function extractBlogFaq(content: string) {
  const entries: { question: string; answer: string }[] = [];
  let inFaq = false;
  let current: (typeof entries)[number] | undefined;

  for (const node of fromMarkdown(content).children) {
    if (node.type === "heading" && node.depth <= 2) {
      inFaq = node.depth === 2 && readableText(node).trim() === "FAQ";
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
