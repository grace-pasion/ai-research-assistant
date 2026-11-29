import { describe, expect, it } from "vitest";
import {
  parseRememberedPaperListSort,
  paperListSortStorageKey,
  readRememberedPaperListSort,
  rememberPaperListSort,
} from "./paperListSortMemory";

describe("remembered paper-list sort", () => {
  it("accepts supported sort values and rejects invalid stored values", () => {
    expect(parseRememberedPaperListSort("title")).toBe("title");
    expect(parseRememberedPaperListSort("year_desc")).toBe("year_desc");
    expect(parseRememberedPaperListSort("year_asc")).toBe("year_asc");
    expect(parseRememberedPaperListSort("saved")).toBe("saved");
    expect(parseRememberedPaperListSort("unexpected")).toBeNull();
    expect(parseRememberedPaperListSort(null)).toBeNull();
  });

  it("scopes saved sorts to both the user and project", () => {
    expect(paperListSortStorageKey("user-1", "project-1"))
      .toBe("fieldnotes:paper-list-sort:user-1:project-1");
    expect(paperListSortStorageKey("user-1", "project-2"))
      .not.toBe(paperListSortStorageKey("user-2", "project-2"));
  });

  it("round-trips the selection without leaking it to another user or project", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    rememberPaperListSort(storage, "user-1", "project-1", "year_desc");

    expect(readRememberedPaperListSort(storage, "user-1", "project-1")).toBe("year_desc");
    expect(readRememberedPaperListSort(storage, "user-1", "project-2")).toBeNull();
    expect(readRememberedPaperListSort(storage, "user-2", "project-1")).toBeNull();
  });
});
