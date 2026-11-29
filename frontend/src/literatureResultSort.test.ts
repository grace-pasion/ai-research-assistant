import { describe, expect, it } from "vitest";
import { sortLiteratureSearchResults } from "./literatureResultSort";
import type { Paper } from "./types";

function paper(title: string, year: number | null, citationCount: number | null): Paper {
  return {
    paper_id: title,
    external_paper_id: title,
    api_provider: "openalex",
    title,
    abstract: null,
    publication_year: year,
    doi: null,
    paper_url: null,
    venue: null,
    citation_count: citationCount,
    authors: [],
    saved: false,
    is_pinned: false,
    has_imported_full_text: false,
    screening_status: "unread",
    screening_note: "",
    screening_exclusion_reason: null,
    screening_decisions: [],
    screening_assignments: [],
    screening_disagreement: false,
    tags: [],
    metadata: {},
  };
}

describe("literature search result sorting", () => {
  it("keeps the relevance order by default without mutating search results", () => {
    const papers = [
      paper("First", 2020, 4),
      paper("Second", 2025, 100),
    ];

    const sorted = sortLiteratureSearchResults(papers, "relevance");

    expect(sorted.map(({ title }) => title)).toEqual(["First", "Second"]);
    expect(sorted).not.toBe(papers);
    expect(papers.map(({ title }) => title)).toEqual(["First", "Second"]);
  });

  it("sorts newest years first, keeps relevance order for ties, and puts missing years last", () => {
    const papers = [
      paper("Older", 2021, 0),
      paper("First 2024", 2024, 0),
      paper("Unknown year", null, 0),
      paper("Second 2024", 2024, 0),
      paper("Invalid year", 0, 0),
      paper("Newest", 2026, 0),
    ];

    expect(sortLiteratureSearchResults(papers, "year_desc").map(({ title }) => title)).toEqual([
      "Newest",
      "First 2024",
      "Second 2024",
      "Older",
      "Unknown year",
      "Invalid year",
    ]);
    expect(papers.map(({ title }) => title)).toEqual([
      "Older",
      "First 2024",
      "Unknown year",
      "Second 2024",
      "Invalid year",
      "Newest",
    ]);
  });

  it("sorts most citations first, keeps relevance order for ties, and treats zero as a valid count", () => {
    const papers = [
      paper("First with 10", 2020, 10),
      paper("Unknown citations", 2020, null),
      paper("Zero citations", 2020, 0),
      paper("Second with 10", 2020, 10),
      paper("Invalid citations", 2020, -1),
    ];

    expect(sortLiteratureSearchResults(papers, "citation_count_desc").map(({ title }) => title))
      .toEqual([
        "First with 10",
        "Second with 10",
        "Zero citations",
        "Unknown citations",
        "Invalid citations",
      ]);
  });
});
