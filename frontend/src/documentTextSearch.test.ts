import { describe, expect, it } from "vitest";
import {
  findDocumentTextMatches,
  moveTextMatchIndex,
  segmentDocumentTextForSearch,
} from "./documentTextSearch";

describe("document text search", () => {
  it("finds case-insensitive overlapping phrase matches", () => {
    expect(findDocumentTextMatches("Banana banana", " ana "))
      .toEqual([
        { start: 1, end: 4 },
        { start: 3, end: 6 },
        { start: 8, end: 11 },
        { start: 10, end: 13 },
      ]);
  });

  it("returns code-point ranges when the source contains non-BMP characters", () => {
    expect(findDocumentTextMatches("🧪 Alpha ALPHA", "alpha"))
      .toEqual([
        { start: 2, end: 7 },
        { start: 8, end: 13 },
      ]);
  });

  it("returns no matches for blank or absent queries", () => {
    expect(findDocumentTextMatches("Some source text", " \n\t ")).toEqual([]);
    expect(findDocumentTextMatches("Some source text", "missing")).toEqual([]);
  });

  it("wraps previous and next navigation across the match list", () => {
    expect(moveTextMatchIndex(2, 1, 3)).toBe(0);
    expect(moveTextMatchIndex(0, -1, 3)).toBe(2);
    expect(moveTextMatchIndex(0, 1, 0)).toBe(0);
  });

  it("segments excerpts into plain and highlighted text, merging overlapping matches", () => {
    expect(segmentDocumentTextForSearch("Banana!", "ana")).toEqual([
      { text: "B", matched: false },
      { text: "anana", matched: true },
      { text: "!", matched: false },
    ]);
  });

  it("keeps Unicode match segments aligned with code-point offsets", () => {
    expect(segmentDocumentTextForSearch("🧪 Alpha", "alpha")).toEqual([
      { text: "🧪 ", matched: false },
      { text: "Alpha", matched: true },
    ]);
  });

  it("returns an unhighlighted segment when no excerpt text matches", () => {
    expect(segmentDocumentTextForSearch("Nothing here", "missing"))
      .toEqual([{ text: "Nothing here", matched: false }]);
  });
});
