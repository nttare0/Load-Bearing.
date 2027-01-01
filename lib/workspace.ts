import type { Analysis } from "./schema";
import type { Folder, Resource } from "./resources";
import { type ChatImage, isChatImage } from "./images";

/**
 * Workspaces.
 *
 * A workspace is how the left rail groups work: it owns the plans, the reports
 * made from them, and the thread you had about each one. It is a browser
 * concept — nothing here is sent anywhere, and the server only ever sees a
 * single analysis it is asked to store.
 *
 * Kept deliberately unlike the rest of the app's schemas: the shapes are small,
 * hand-rolled and forgiving on read, because a workspace is a convenience and
 * must never be the reason a report is lost.
 */

export type MessageRole = "user" | "assistant";

/**
 * A file the person attached to a turn. Only what is known about it is kept:
 * its name, its size, and its page count when the reader could count pages.
 * The file itself is never stored, so there is nothing to encrypt or export
 * beyond the text that already went into the message.
 */
export type MessageFile = {
  name: string;
  size: number;
  pages: number | null;
};

/** A page a searched answer was drawn from, as the provider reported it. */
export type MessageSource = {
  /** Stable within the answer; the URL itself, deduplicated upstream. */
  id: string;
  title: string;
  url: string;
  site?: string;
};

/** One turn of research. The report a turn produced is referenced, not copied. */
export type Message = {
  id: string;
  role: MessageRole;
  /** What the user pasted, or what the analyst said back. */
  text: string;
  at: string;
  /** Set on the turn that produced a report. */
  analysisId?: string;
  /** Set on the turn that only read the workspace and answered in prose. */
  kind?: "report" | "answer" | "error" | "act";
  /**
   * Where an answer came from. "workspace": the reports in this workspace.
   * "general": the model's own knowledge, not checked against any source.
   */
  basis?: "workspace" | "general";
  /**
   * Set when a general answer was searched just now rather than recalled.
   * Fresher than training data, still not checked evidence — the thread
   * words it exactly that way.
   */
  searched?: boolean;
  /** Pages the search behind a general answer actually returned, if reported. */
  sources?: MessageSource[];
  /**
   * What each pass cost in wall clock, when the turn produced a report. Kept
   * with the turn so a slow run is visible after the fact, not only while it
   * is running.
   */
  passes?: { stage: string; ms: number }[];
  /** Files attached to this turn, as metadata only. */
  files?: MessageFile[];
  /**
   * Pictures in this turn: attached by the person, or made by the model. Kept
   * in the chat itself, shrunk on the way in, so they survive a reload.
   */
  images?: ChatImage[];
  /** Naming what this turn looked at, so a thread is auditable. */
  lookedAt?: { analyses: number; claims: number; tested: number };
  /**
   * The thinking steps this turn produced.
   *
   * Kept with the turn rather than thrown away when the report renders: the
   * reasoning panel collapses to a summary, but the summary is only honest if
   * the steps behind it are still there to open.
   */
  reasoning?: { pass: string; kind: "think" | "found" | "check" | "warn"; text: string; ms?: number }[];
};

export type Workspace = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** A timestamp, when archived. Archived workspaces stay available for restore. */
  archivedAt?: string;
  messages: Message[];
  /** Saved plans, so a report can be traced back to the text that produced it. */
  plans: { id: string; text: string; at: string; title: string }[];
  /** Folders and the things in them. Shapes live in lib/resources.ts. */
  folders: Folder[];
  resources: Resource[];
  /**
   * Set on a branch: the chat it was taken from. Branches are one level deep,
   * so this always points at the main chat, never at another branch.
   */
  parentId?: string;
};

const KEY = "load-bearing:workspaces";
const CURRENT = "load-bearing:current-workspace";

/**
 * A new id for a chat, workspace, plan or report: a UUID (RFC 4122, version 4).
 * Uses the browser's own generator when it has one, and builds the same shape
 * from random bytes when it doesn't. Ids saved before this change keep their
 * old form; nothing is rewritten.
 */
export function newId(): string {
  const source = (globalThis as { crypto?: Partial<Crypto> }).crypto;
  if (source?.randomUUID) return source.randomUUID();
  const bytes = new Uint8Array(16);
  if (source?.getRandomValues) source.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * A workspace with nothing in it is a **new chat**, not a workspace with a bad
 * name.
 *
 * This is the distinction the interface now makes, following arena.ai/agent:
 * "New chat" is a verb that opens a blank thread, and it stays a new chat until
 * the first thing lands in it. The moment a plan is sent, the title comes from
 * the plan's own words and the row in the list becomes a chat you can find
 * again. Naming the empty state "Untitled workspace" put a filing-cabinet label
 * on something that was really an invitation to type.
 */
export const NEW_CHAT_TITLE = "New chat";

/** Whether a workspace is still the blank one a new chat opens. */
export function isNewChat(workspace: Pick<Workspace, "messages" | "plans">): boolean {
  return workspace.messages.length === 0 && workspace.plans.length === 0;
}

/** The row's title: its name, or the truth about it if nobody has named it yet. */
export function titleOf(workspace: Workspace): string {
  if (isNewChat(workspace)) return NEW_CHAT_TITLE;
  return workspace.name;
}

/**
 * Where pressing **New chat** should land.
 *
 * Either the blank chat that already exists, or a fresh one. Pulled out of the
 * page so the rule can be tested without a browser: pressing New chat twice must
 * not make two blanks.
 */
export function newChatTarget(
  workspaces: Workspace[],
  make: () => Workspace = createWorkspace
): { workspace: Workspace; reused: boolean } {
  const blank = workspaces.find((workspace) => !workspace.archivedAt && isNewChat(workspace));
  return blank ? { workspace: blank, reused: true } : { workspace: make(), reused: false };
}

export function createWorkspace(name = NEW_CHAT_TITLE): Workspace {
  const now = new Date().toISOString();
  return {
    id: newId(),
    name: name.trim() || NEW_CHAT_TITLE,
    createdAt: now,
    updatedAt: now,
    messages: [],
    plans: [],
    folders: [],
    resources: [],
  };
}

/**
 * The title a chat takes from its first plan.
 *
 * Two things were wrong with the old version, and both produced the same bad
 * title:
 *
 *   - a first line of one or two words ("Meals.") passed the length check and
 *     became the title, so a real plan about a real kitchen was filed as "Meals";
 *   - anything shorter than that fell back to "Untitled workspace", which is the
 *     filing-cabinet label this interface is trying to stop using.
 *
 * A line is only a title if it is at least three words. Otherwise the title comes
 * from the plan's first clause, which is always there — you cannot send a plan
 * with nothing in it — and only an empty string is a new chat.
 */
export function nameFromPlan(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return NEW_CHAT_TITLE;

  /** Trim a candidate to a readable length, without punctuation at the end. */
  const tidy = (value: string) =>
    value.trim().split(" ").slice(0, 7).join(" ").replace(/[.,;:!?]+$/, "").trim();

  const firstLine = text.trim().split(/\n/)[0]?.replace(/\s+/g, " ").trim() ?? "";
  if (firstLine.split(" ").filter(Boolean).length >= 3) {
    const candidate = tidy(firstLine);
    if (candidate.length > 3) return candidate;
  }

  // Short first line: the first *sentence* with enough words to be a title, and
  // the first clause of that. Skipping the short ones matters — "Meals." is a
  // label above the plan, not the plan.
  for (const sentence of clean.split(/(?<=[.!?])\s+/)) {
    if (sentence.split(" ").filter(Boolean).length < 3) continue;
    const candidate = tidy(sentence.split(/[,;:]/)[0] ?? sentence);
    if (candidate.length > 3) return candidate;
  }
  return NEW_CHAT_TITLE;
}

export type WorkspacesReadResult =
  | { kind: "empty" }
  | { kind: "ok"; workspaces: Workspace[] }
  | { kind: "invalid"; raw: string }
  | { kind: "unavailable" };

/** Read workspace data without conflating an empty store with a failed read. */
export function readWorkspacesResult(): WorkspacesReadResult {
  let raw: string | null;
  try {
    if (typeof localStorage === "undefined") return { kind: "unavailable" };
    raw = localStorage.getItem(KEY);
  } catch {
    return { kind: "unavailable" };
  }
  if (raw === null) return { kind: "empty" };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { kind: "invalid", raw };
    const values: unknown[] = parsed;
    if (values.length === 0) return { kind: "empty" };

    const workspaces: Workspace[] = [];
    for (const value of values) {
      if (!isPersistedWorkspace(value)) return { kind: "invalid", raw };
      workspaces.push({
        ...value,
        folders: value.folders ?? [],
        resources: value.resources ?? [],
      });
    }
    return { kind: "ok", workspaces };
  } catch {
    return { kind: "invalid", raw };
  }
}

export type WorkspaceReadIssue = Extract<WorkspacesReadResult, { kind: "invalid" | "unavailable" }>;

export type WorkspaceHydrationState = {
  workspaces: Workspace[];
  currentId: string;
  persistInitial: boolean;
  issue: WorkspaceReadIssue | null;
};

/** Resolve the initial session without treating a failed read as an empty store. */
export function hydrateWorkspaceState(
  result: WorkspacesReadResult,
  savedCurrentId: string | null,
  make: () => Workspace = createWorkspace
): WorkspaceHydrationState {
  if (result.kind === "ok" && result.workspaces.length > 0) {
    const current = result.workspaces.find((workspace) => workspace.id === savedCurrentId) ?? result.workspaces[0];
    return {
      workspaces: result.workspaces,
      currentId: current.id,
      persistInitial: false,
      issue: null,
    };
  }

  const workspace = make();
  return {
    workspaces: [workspace],
    currentId: workspace.id,
    persistInitial: result.kind === "empty" || result.kind === "ok",
    issue: result.kind === "invalid" || result.kind === "unavailable" ? result : null,
  };
}

/**
 * The outcome of a browser-local write. `saved: false` means the value is only
 * in this tab's memory: the browser refused it (full, or storage unavailable).
 * Callers must not describe a failed write as durably saved.
 */
export type WriteOutcome = { saved: true } | WriteFailure;
export type WriteFailure = { saved: false; reason: "quota" | "unavailable" };

/** Browsers report a full store in several ways; all of them mean "quota". */
function isQuotaError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const e = error as { name?: unknown; code?: unknown };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014
  );
}

function writeItem(key: string, value: string): WriteOutcome {
  try {
    if (typeof localStorage === "undefined") return { saved: false, reason: "unavailable" };
    localStorage.setItem(key, value);
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: isQuotaError(error) ? "quota" : "unavailable" };
  }
}

/**
 * The exact text a recovery export contains: the same array format the store
 * uses, so an export can be read back by this app or inspected by hand.
 */
export function exportWorkspacesText(list: Workspace[]): string {
  return JSON.stringify(list, null, 2);
}

export function writeWorkspaces(list: Workspace[]): WriteOutcome {
  let value: string;
  try {
    value = JSON.stringify(list);
  } catch {
    return { saved: false, reason: "unavailable" };
  }
  return writeItem(KEY, value);
}

/** The current-workspace ID, or null. Storage that cannot be read is not an error here. */
export function readCurrentId(): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(CURRENT);
  } catch {
    return null;
  }
}

export function writeCurrentId(id: string): WriteOutcome {
  // Non-fatal on failure: it defaults to the first workspace on reload.
  return writeItem(CURRENT, id);
}

type PersistedWorkspace = Omit<Workspace, "folders" | "resources"> &
  Partial<Pick<Workspace, "folders" | "resources">>;
type MessagePass = NonNullable<Message["passes"]>[number];
type MessageLookedAt = NonNullable<Message["lookedAt"]>;
type MessageReasoning = NonNullable<Message["reasoning"]>[number];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isArrayOf<T>(value: unknown, isItem: (value: unknown) => value is T): value is T[] {
  return Array.isArray(value) && (value as unknown[]).every(isItem);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isMessagePass(value: unknown): value is MessagePass {
  return isObject(value) && typeof value.stage === "string" && isFiniteNumber(value.ms);
}

function isMessageLookedAt(value: unknown): value is MessageLookedAt {
  return isObject(value) &&
    isFiniteNumber(value.analyses) &&
    isFiniteNumber(value.claims) &&
    isFiniteNumber(value.tested);
}

function isMessageReasoning(value: unknown): value is MessageReasoning {
  return isObject(value) &&
    typeof value.pass === "string" &&
    (value.kind === "think" || value.kind === "found" || value.kind === "check" || value.kind === "warn") &&
    typeof value.text === "string" &&
    (value.ms === undefined || isFiniteNumber(value.ms));
}

function isMessageSource(value: unknown): value is MessageSource {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    value.id.length <= 600 &&
    typeof value.title === "string" &&
    value.title.length <= 600 &&
    typeof value.url === "string" &&
    value.url.length > 0 &&
    value.url.length <= 1200 &&
    (value.site === undefined || typeof value.site === "string")
  );
}

function isMessageFile(value: unknown): value is MessageFile {
  return isObject(value) &&
    typeof value.name === "string" &&
    value.name.length <= 300 &&
    isFiniteNumber(value.size) &&
    value.size >= 0 &&
    (value.pages === null || (isFiniteNumber(value.pages) && Number.isInteger(value.pages) && value.pages > 0));
}

function isMessage(value: unknown): value is Message {
  return isObject(value) &&
    typeof value.id === "string" &&
    (value.role === "user" || value.role === "assistant") &&
    typeof value.text === "string" &&
    typeof value.at === "string" &&
    (value.analysisId === undefined || typeof value.analysisId === "string") &&
    (value.kind === undefined || value.kind === "report" || value.kind === "answer" || value.kind === "error" || value.kind === "act") &&
    (value.basis === undefined || value.basis === "workspace" || value.basis === "general") &&
    (value.searched === undefined || typeof value.searched === "boolean") &&
    (value.passes === undefined || isArrayOf(value.passes, isMessagePass)) &&
    (value.lookedAt === undefined || isMessageLookedAt(value.lookedAt)) &&
    (value.files === undefined || isArrayOf(value.files, isMessageFile)) &&
    (value.images === undefined || isArrayOf(value.images, isChatImage)) &&
    (value.sources === undefined || isArrayOf(value.sources, isMessageSource)) &&
    (value.reasoning === undefined || isArrayOf(value.reasoning, isMessageReasoning));
}

function isPlan(value: unknown): value is Workspace["plans"][number] {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.text === "string" &&
    typeof value.at === "string" &&
    typeof value.title === "string";
}

function isFolder(value: unknown): value is Folder {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.parentId === null || typeof value.parentId === "string") &&
    typeof value.createdAt === "string" &&
    (value.origin === "you" || value.origin === "model");
}

function isResource(value: unknown): value is Resource {
  return isObject(value) &&
    typeof value.id === "string" &&
    (value.kind === "analysis" || value.kind === "note" || value.kind === "file") &&
    typeof value.title === "string" &&
    (value.body === undefined || typeof value.body === "string") &&
    (value.analysisId === undefined || typeof value.analysisId === "string") &&
    (value.folderId === null || typeof value.folderId === "string") &&
    typeof value.createdAt === "string" &&
    (value.origin === "you" || value.origin === "model" || value.origin === "attach");
}

function isPersistedWorkspace(value: unknown): value is PersistedWorkspace {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    (value.archivedAt === undefined || typeof value.archivedAt === "string") &&
    isArrayOf(value.messages, isMessage) &&
    isArrayOf(value.plans, isPlan) &&
    (value.parentId === undefined || typeof value.parentId === "string") &&
    (value.folders === undefined || isArrayOf(value.folders, isFolder)) &&
    (value.resources === undefined || isArrayOf(value.resources, isResource));
}

/**
 * Roll a workspace up for the rail: what it holds and how much of it is
 * settled. Reading count is derived from the messages, never counted twice.
 */
export function workspaceFacts(workspace: Workspace, analyses: Record<string, Analysis>) {
  const reports = workspace.messages.filter((m) => m.analysisId && analyses[m.analysisId]);
  let tested = 0;
  let total = 0;
  for (const message of reports) {
    const analysis = analyses[message.analysisId!];
    if (!analysis) continue;
    total += analysis.claims.length;
    tested += analysis.claims.filter((c) => c.outcome).length;
  }
  return { reports: reports.length, tested, total };
}

/**
 * Branch a chat at one message: a new chat that starts with everything up to
 * and including that message, then goes its own way. Plans and reports are
 * copied as they stood at that point; the reports themselves are shared, not
 * duplicated (see the report guard in the page).
 *
 * Returns null when the message is not in the chat.
 */
export function branchWorkspace(
  parent: Workspace,
  messageId: string,
  options: { id: string; name: string; now: string }
): Workspace | null {
  const index = parent.messages.findIndex((message) => message.id === messageId);
  if (index < 0) return null;
  const messages = parent.messages.slice(0, index + 1);
  const cutoff = messages[messages.length - 1].at;
  const reportIds = new Set(messages.map((message) => message.analysisId).filter((id): id is string => Boolean(id)));
  const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  return {
    id: options.id,
    name: options.name,
    createdAt: options.now,
    updatedAt: options.now,
    messages: copy(messages),
    plans: copy(parent.plans.filter((plan) => plan.at <= cutoff || reportIds.has(plan.id))),
    folders: copy(parent.folders),
    resources: copy(parent.resources),
    parentId: parent.parentId ?? parent.id,
  };
}

/**
 * Make a branch the main chat. It takes the main chat's name and place; the
 * main chat and every other branch are archived under it, so nothing is lost
 * and any of them can be restored from search.
 *
 * Returns the list unchanged when the id is not a branch.
 */
export function promoteBranch(list: Workspace[], branchId: string, now: string): Workspace[] {
  const winner = list.find((workspace) => workspace.id === branchId);
  if (!winner?.parentId) return list;
  const rootId = winner.parentId;
  const root = list.find((workspace) => workspace.id === rootId);
  if (!root) return list;
  return list.map((workspace) => {
    if (workspace.id === winner.id) {
      return { ...workspace, name: root.name, parentId: undefined, archivedAt: undefined, updatedAt: now };
    }
    if (workspace.id === root.id || workspace.parentId === rootId) {
      return { ...workspace, parentId: winner.id, archivedAt: workspace.archivedAt ?? now, updatedAt: now };
    }
    return workspace;
  });
}
