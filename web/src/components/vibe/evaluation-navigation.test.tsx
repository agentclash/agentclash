import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EvaluationNavigation } from "./evaluation-navigation";
import { getDocBySlug } from "@/lib/docs";
import type { Session } from "@/lib/vibe";
import type { CollectionStatus } from "@/lib/use-vibe-collection";
// The sidebar reads the signed-in user and the current URL for its Sign in link.
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@workos-inc/authkit-nextjs/components", () => ({ useAuth: () => ({ loading: false, user: null }) }));
vi.mock("framer-motion", () => ({ useReducedMotion: () => true, motion: { aside: ({children}: React.PropsWithChildren) => <aside>{children}</aside>, span: ({children}: React.PropsWithChildren) => <span>{children}</span> } }));
vi.mock("@/components/ui/sheet", () => ({ Sheet: ({children}: React.PropsWithChildren) => <>{children}</>, SheetContent: () => null, SheetDescription: () => null, SheetTitle: () => null, SheetTrigger: ({children}: React.PropsWithChildren) => <button>{children}</button> }));
it("discards obsolete metadata failures and resets pending controls on project switch", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node);
  document.body.append(node);
  const session = { id: "first", document: { artifacts: [] }, operations: [] } as unknown as Session;
  let reject!: (e: Error) => void;
  const metadata = () => new Promise<boolean>((_, no) => { reject = no; });
  const render = (selected: Session) => root.render(<EvaluationNavigation contexts={[selected]} session={selected} choosing={false} disabled={false} onMetadata={metadata} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>);
  try {
    await act(async () => render(session));
    await act(async () => Array.from(node.querySelectorAll("summary")).find(summary => summary.textContent === "Project actions")!.click());
    const archive = () => Array.from(node.querySelectorAll("button")).find(b => b.textContent === "Archive project")!;
    await act(async () => archive().click());
    expect(archive().disabled).toBe(true);
    await act(async () => render({ ...session, id: "second" }));
    expect(archive().disabled).toBe(false);
    await act(async () => reject(Error("Old project denied")));
    expect(node.textContent).not.toContain("Old project denied");
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});

it("keeps guest project tools out of an empty list and preserves real load errors", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node);
  document.body.append(node);
  const retry = vi.fn();
  const render = (actorScope?: string, status: CollectionStatus = "forbidden") => root.render(<EvaluationNavigation actorScope={actorScope} contexts={[]} session={null} choosing disabled={false} listStatus={status} onRetryList={retry} onArchiveMode={()=>{}} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>);
  try {
    await act(async () => render("guest", "ready"));
    expect(node.querySelector(".vibe-entry-topbar")).not.toBeNull();
    expect(node.querySelector(".vibe-sidebar")).toBeNull();
    expect(node.textContent).toContain("Projects");
    expect(node.textContent).not.toContain("Retry");
    await act(async () => render("guest", "loading"));
    expect(node.textContent).toContain("Loading projects…");
    expect(node.textContent).not.toContain("Retry");
    await act(async () => render());
    expect(node.querySelector('input[type="search"]')).toBeNull();
    expect(node.querySelector('select')).toBeNull();
    expect(node.textContent).toContain("Couldn’t load your projects.");
    expect(node.textContent).not.toContain("access to this workspace");
    const retryButton = Array.from(node.querySelectorAll("button")).find(button => button.textContent?.includes("Retry"))!;
    await act(async () => retryButton.click());
    expect(retry).toHaveBeenCalledOnce();
    await act(async () => render("user:one"));
    expect(node.textContent).toContain("access to this workspace");
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});

it("keeps list tools reachable after search misses and switching to an empty archive", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node);
  document.body.append(node);
  const session = { id: "first", document: { artifacts: [] }, operations: [] } as unknown as Session;
  const render = (contexts: Session[], archiveMode: "exclude" | "only") => root.render(<EvaluationNavigation contexts={contexts} session={null} choosing disabled={false} archiveMode={archiveMode} onArchiveMode={()=>{}} onRetryList={()=>{}} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>);
  const projects = Array.from({ length: 7 }, (_, i) => ({ ...session, id: `project-${i}` }));
  try {
    // A short list shows no search, but the archive filter and refresh stay reachable.
    await act(async () => render(projects.slice(0, 6), "exclude"));
    expect(node.querySelector('input[type="search"]')).toBeNull();
    expect(node.querySelector('select[aria-label="Project archive filter"]')).not.toBeNull();
    expect(node.querySelector('button[aria-label="Refresh projects"]')).not.toBeNull();
    expect(node.textContent).not.toContain("The server returns the latest 100 projects");
    await act(async () => render(projects, "exclude"));
    const search = node.querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "no matching title");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(node.querySelector('[data-evaluation-id]')).toBeNull();
    expect(node.querySelector('input[type="search"]')).toBe(search);
    expect(search.placeholder).toBe("Search projects");
    expect(document.getElementById(search.getAttribute("aria-describedby")!)?.textContent).toContain("latest 100 projects");
    await act(async () => render([], "only"));
    expect(node.querySelector<HTMLSelectElement>('select')?.value).toBe("only");
    expect(node.querySelector('input[type="search"]')).toBe(search);
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});

it("groups project actions and retains rename input and failure recovery", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node);
  document.body.append(node);
  const session = { id: "first", document: { artifacts: [] }, operations: [] } as unknown as Session;
  const metadata = vi.fn().mockRejectedValue(Error("Could not save this title"));
  const button = (label: string) => Array.from(node.querySelectorAll("button")).find(button => button.textContent === label)!;
  try {
    await act(async () => root.render(<EvaluationNavigation contexts={[session]} session={session} choosing={false} disabled={false} onMetadata={metadata} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>));
    const summary = Array.from(node.querySelectorAll("summary")).find(summary => summary.textContent === "Project actions")!;
    expect(summary).toBeDefined();
    const details = summary.parentElement as HTMLDetailsElement;
    expect(details.open).toBe(false);
    await act(async () => summary.click());
    await act(async () => button("Rename project").click());
    const input = node.querySelector<HTMLInputElement>('[aria-label="Project title"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Renamed project");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => summary.click());
    await act(async () => summary.click());
    expect(input.value).toBe("Renamed project");
    await act(async () => button("Save title").click());
    expect(details.open).toBe(true);
    expect(node.querySelector('[role="alert"]')?.textContent).toBe("Could not save this title");
    expect(input.value).toBe("Renamed project");
    expect(metadata).toHaveBeenCalledWith(session, { title: "Renamed project" });
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});

it("PR7 associates a rename failure with the title beside Save title", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node); document.body.append(node);
  const session = { id: "rename", document: { artifacts: [] }, operations: [] } as unknown as Session;
  const metadata = vi.fn(async () => { throw Error("Use a shorter title."); });
  try {
    await act(async () => root.render(<EvaluationNavigation contexts={[session]} session={session} choosing={false} disabled={false} onMetadata={metadata} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>));
    const button = (name: string) => [...node.querySelectorAll<HTMLButtonElement>("button")].find(b => b.textContent === name)!;
    await act(async () => button("Rename project").click());
    await act(async () => button("Save title").click());
    const title = node.querySelector<HTMLInputElement>('[aria-label="Project title"]')!;
    const error = document.getElementById(title.getAttribute("aria-describedby")!);
    expect(error?.textContent).toBe("Use a shorter title.");
    expect(error?.nextElementSibling).toBe(button("Save title"));
    expect(node.querySelectorAll('[role="alert"]')).toHaveLength(1);
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});

it("draws the archive filter as the list heading with its own chevron, and keeps the plain label without a filter", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node);
  document.body.append(node);
  const session = { id: "first", document: { artifacts: [] }, operations: [] } as unknown as Session;
  const render = (filter: boolean) => root.render(<EvaluationNavigation contexts={[session]} session={null} choosing disabled={false} archiveMode="exclude" onArchiveMode={filter ? () => {} : undefined} onRetryList={()=>{}} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>);
  try {
    await act(async () => render(true));
    const select = node.querySelector<HTMLSelectElement>('select[aria-label="Project archive filter"]')!;
    // The wrapper holds the select and one decorative chevron; the options and the name do not change.
    expect(select.parentElement!.className).toBe("vibe-sidebar-filter-wrap");
    const chevron = select.parentElement!.querySelector(":scope > svg")!;
    expect(chevron.getAttribute("aria-hidden")).toBe("true");
    expect(Array.from(select.options, option => option.textContent)).toEqual(["Active projects", "Archived projects", "All projects"]);
    expect(node.querySelector(".vibe-sidebar-tools .vibe-sidebar-label")).toBeNull();
    // Without a filter handler the list keeps its plain heading and draws no chevron.
    await act(async () => render(false));
    expect(node.querySelector("select")).toBeNull();
    expect(node.querySelector(".vibe-sidebar-filter-wrap")).toBeNull();
    expect(node.querySelector(".vibe-sidebar-tools .vibe-sidebar-label")!.textContent).toBe("Your projects");
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});

it("points the guest entry Help link at a docs page that exists", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const node = document.createElement("div"), root = createRoot(node);
  document.body.append(node);
  try {
    await act(async () => root.render(<EvaluationNavigation actorScope="guest" contexts={[]} session={null} choosing disabled={false} listStatus="ready" onRetryList={()=>{}} onArchiveMode={()=>{}} onNew={()=>{}} onSwitch={()=>{}} onSettings={()=>{}} onSavedWork={()=>{}}>{()=>null}</EvaluationNavigation>));
    const help = Array.from(node.querySelectorAll<HTMLAnchorElement>('.vibe-entry-topbar nav a')).find(link => link.textContent === "Help")!;
    expect(help).toBeDefined();
    const href = help.getAttribute("href")!;
    expect(href.startsWith("/docs/")).toBe(true);
    expect(getDocBySlug(href.slice("/docs/".length).split("/").filter(Boolean)), href).not.toBeNull();
  } finally { await act(async () => root.unmount()); node.remove(); vi.unstubAllGlobals(); }
});
