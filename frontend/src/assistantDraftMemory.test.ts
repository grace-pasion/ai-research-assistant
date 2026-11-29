import { describe, expect, it } from "vitest";
import {
  assistantDraftStorageKey,
  forgetAssistantDraft,
  readStoredAssistantDraft,
  rememberAssistantDraft,
  type StoredAssistantDraft,
} from "./assistantDraftMemory";

function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const entries = new Map<string, string>();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => { entries.set(key, value); },
    removeItem: (key) => { entries.delete(key); },
  };
}

const storedDraft: StoredAssistantDraft = {
  question: "What do the sources say?",
  mode: "compare",
  draft: {
    answer: "A draft answer.",
    sources: [{
      kind: "document",
      source_id: "document-1",
      title: "Source document",
      excerpt: "Supporting passage",
      document_id: "document-1",
      page_number: 1,
      paper_id: null,
      paper_url: null,
    }],
    approval_token: "signed-review-token",
    review_required: true,
    message: "Review before saving.",
  },
};

describe("assistant draft browser storage", () => {
  it("restores a draft only for its user, project, and conversation", () => {
    const storage = memoryStorage();
    rememberAssistantDraft(storage, "user-1", "project-1", "conversation-1", storedDraft);

    expect(readStoredAssistantDraft(storage, "user-1", "project-1", "conversation-1"))
      .toEqual(storedDraft);
    expect(readStoredAssistantDraft(storage, "user-2", "project-1", "conversation-1"))
      .toBeNull();
    expect(readStoredAssistantDraft(storage, "user-1", "project-2", "conversation-1"))
      .toBeNull();
    expect(readStoredAssistantDraft(storage, "user-1", "project-1", null)).toBeNull();
  });

  it("keeps new-conversation drafts separate from existing conversations", () => {
    expect(assistantDraftStorageKey("user", "project", null))
      .not.toBe(assistantDraftStorageKey("user", "project", "conversation"));
  });

  it("removes only the explicitly discarded conversation draft", () => {
    const storage = memoryStorage();
    rememberAssistantDraft(storage, "user-1", "project-1", "conversation-1", storedDraft);
    rememberAssistantDraft(storage, "user-1", "project-1", "conversation-2", storedDraft);

    forgetAssistantDraft(storage, "user-1", "project-1", "conversation-1");

    expect(readStoredAssistantDraft(storage, "user-1", "project-1", "conversation-1")).toBeNull();
    expect(readStoredAssistantDraft(storage, "user-1", "project-1", "conversation-2"))
      .toEqual(storedDraft);
  });

  it("removes malformed stored data and reports the problem", () => {
    const storage = memoryStorage();
    const key = assistantDraftStorageKey("user-1", "project-1", null);
    storage.setItem(key, "{");

    expect(() => readStoredAssistantDraft(storage, "user-1", "project-1", null))
      .toThrow("unreadable");
    expect(storage.getItem(key)).toBeNull();
  });

  it("removes structurally invalid saved drafts instead of restoring partial data", () => {
    const storage = memoryStorage();
    const key = assistantDraftStorageKey("user-1", "project-1", null);
    storage.setItem(key, JSON.stringify({ ...storedDraft, draft: { answer: "Incomplete" } }));

    expect(() => readStoredAssistantDraft(storage, "user-1", "project-1", null))
      .toThrow("invalid");
    expect(storage.getItem(key)).toBeNull();
  });
});
