import type { Draft, Source } from "./types";

export type AssistantDraftMode = "question" | "compare" | "directions";

export type StoredAssistantDraft = {
  draft: Draft;
  question: string;
  mode: AssistantDraftMode;
};

type AssistantDraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function assistantDraftStorageKey(
  userId: string,
  projectId: string,
  conversationId: string | null,
): string {
  return `fieldnotes:assistant-draft:${userId}:${projectId}:${conversationId ?? "new"}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isSource(value: unknown): value is Source {
  if (!isRecord(value)) return false;
  return (
    (value.kind === "document" || value.kind === "paper")
    && typeof value.source_id === "string"
    && typeof value.title === "string"
    && typeof value.excerpt === "string"
    && isNullableString(value.document_id)
    && (value.page_number === null || typeof value.page_number === "number")
    && isNullableString(value.paper_id)
    && isNullableString(value.paper_url)
  );
}

function isDraft(value: unknown): value is Draft {
  return (
    isRecord(value)
    && typeof value.answer === "string"
    && Array.isArray(value.sources)
    && value.sources.every(isSource)
    && typeof value.approval_token === "string"
    && value.review_required === true
    && typeof value.message === "string"
  );
}

function isStoredAssistantDraft(value: unknown): value is StoredAssistantDraft {
  return (
    isRecord(value)
    && isDraft(value.draft)
    && typeof value.question === "string"
    && (value.mode === "question" || value.mode === "compare" || value.mode === "directions")
  );
}

export function readStoredAssistantDraft(
  storage: AssistantDraftStorage,
  userId: string,
  projectId: string,
  conversationId: string | null,
): StoredAssistantDraft | null {
  const key = assistantDraftStorageKey(userId, projectId, conversationId);
  const serialized = storage.getItem(key);
  if (serialized === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    storage.removeItem(key);
    throw new Error("The saved assistant draft was unreadable and has been removed from this browser.");
  }
  if (!isStoredAssistantDraft(parsed)) {
    storage.removeItem(key);
    throw new Error("The saved assistant draft was invalid and has been removed from this browser.");
  }
  return parsed;
}

export function rememberAssistantDraft(
  storage: AssistantDraftStorage,
  userId: string,
  projectId: string,
  conversationId: string | null,
  value: StoredAssistantDraft,
): void {
  storage.setItem(
    assistantDraftStorageKey(userId, projectId, conversationId),
    JSON.stringify(value),
  );
}

export function forgetAssistantDraft(
  storage: AssistantDraftStorage,
  userId: string,
  projectId: string,
  conversationId: string | null,
): void {
  storage.removeItem(assistantDraftStorageKey(userId, projectId, conversationId));
}
