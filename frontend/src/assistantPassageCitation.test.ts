import { describe, expect, it } from "vitest";
import { formatAnswerPassageWithSources } from "./assistantPassageCitation";
import type { Source } from "./types";

const sources: Source[] = [
  {
    kind: "document",
    source_id: "document-1",
    title: "Climate adaptation report",
    excerpt: "",
    document_id: "document-1",
    page_number: 4,
    paper_id: null,
    paper_url: null,
  },
  {
    kind: "paper",
    source_id: "paper-1",
    title: "Coastal resilience",
    excerpt: "",
    document_id: null,
    page_number: null,
    paper_id: "paper-1",
    paper_url: "https://example.org/coastal-resilience",
  },
];

describe("assistant passage citations", () => {
  it("copies the selected passage with unique, readable source references", () => {
    expect(formatAnswerPassageWithSources(
      "  Coastal planning reduced exposure [S2], while local measures improved readiness [S1] [S2].  ",
      sources,
    )).toBe(
      "Coastal planning reduced exposure [S2], while local measures improved readiness [S1] [S2]."
      + "\n\nSources:\n[S2] Coastal resilience — https://example.org/coastal-resilience"
      + "\n[S1] Climate adaptation report (p. 4)",
    );
  });

  it("requires answer text and at least one valid selected citation", () => {
    expect(formatAnswerPassageWithSources("A passage without a citation.", sources)).toBeNull();
    expect(formatAnswerPassageWithSources("[S1]", sources)).toBeNull();
    expect(formatAnswerPassageWithSources("A passage [S0].", sources)).toBeNull();
    expect(formatAnswerPassageWithSources("A passage [S3].", sources)).toBeNull();
    expect(formatAnswerPassageWithSources("A passage [S999999999999999999999].", sources)).toBeNull();
  });
});
