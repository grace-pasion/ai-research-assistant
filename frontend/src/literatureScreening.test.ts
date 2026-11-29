import { describe, expect, it } from "vitest";
import {
  exclusionReasonLabel,
  filterAndSortScreeningPapers,
  hasScreeningFilters,
  hasScreeningDisagreement,
  matchesProjectAdjudication,
  screeningFilterLabels,
  screeningStatusLabel,
} from "./literatureScreening";
import type { Paper, PaperScreeningDecision } from "./types";

function paper(
  title: string,
  status: Paper["screening_status"],
  year: number | null,
  abstract = "",
  isPinned = false,
): Paper {
  return {
    paper_id: title,
    external_paper_id: title,
    api_provider: "openalex",
    title,
    abstract,
    publication_year: year,
    doi: null,
    paper_url: null,
    venue: null,
    citation_count: null,
    authors: [],
    saved: true,
    is_pinned: isPinned,
    has_imported_full_text: false,
    screening_status: status,
    screening_note: "",
    screening_exclusion_reason: null,
    screening_decisions: [],
    screening_assignments: [],
    screening_disagreement: false,
    tags: [],
    metadata: {},
  };
}

describe("literature screening filters and sorting", () => {
  const papers = [
    paper("Zebra study", "unread", 2021),
    paper("Alpha study", "include", 2024, "A queryable abstract"),
    paper("No date", "exclude", null),
  ];

  it("detects active paper filters but ignores sorting defaults and whitespace", () => {
    const emptyMetadataFilters = { tag: "", metadataKey: "", metadataValue: "" };
    expect(hasScreeningFilters("all", "  ", "all", emptyMetadataFilters)).toBe(false);
    expect(hasScreeningFilters("include", "", "all", emptyMetadataFilters)).toBe(true);
    expect(hasScreeningFilters("all", "", 2024, emptyMetadataFilters)).toBe(true);
    expect(hasScreeningFilters("all", "", "all", { ...emptyMetadataFilters, tag: "methods" })).toBe(true);
  });

  it("labels active decision, search, year, and metadata filters", () => {
    expect(screeningFilterLabels("exclude", "  cohort ", 2024, {
      tag: "methods",
      metadataKey: "design",
      metadataValue: "",
    })).toEqual([
      "Decision: Excluded",
      "Search: cohort",
      "Publication year: 2024",
      "Tag: methods",
      "Metadata field: design",
    ]);
    expect(screeningFilterLabels("all", "", "unknown", {
      tag: "",
      metadataKey: "",
      metadataValue: "",
    })).toEqual(["Publication year: Unavailable"]);
  });

  it("uses the same readable decision labels for cards and filters", () => {
    expect([
      screeningStatusLabel("unread"),
      screeningStatusLabel("undecided"),
      screeningStatusLabel("include"),
      screeningStatusLabel("exclude"),
    ]).toEqual(["Unread", "Undecided", "Included", "Excluded"]);
  });

  it("filters by decision and searches paper metadata", () => {
    expect(filterAndSortScreeningPapers(papers, "include", "queryable", "saved").map((item) => item.title))
      .toEqual(["Alpha study"]);
    expect(filterAndSortScreeningPapers(papers, "unread", "", "saved").map((item) => item.title))
      .toEqual(["Zebra study"]);
    expect(filterAndSortScreeningPapers(papers, "exclude", "", "saved").map((item) => item.title))
      .toEqual(["No date"]);
    expect(filterAndSortScreeningPapers(papers, "all", "zebra", "saved").map((item) => item.title))
      .toEqual(["Zebra study"]);
  });

  it("filters by publication year, including papers without a recorded year", () => {
    expect(filterAndSortScreeningPapers(papers, "all", "", "saved", 2024).map((item) => item.title))
      .toEqual(["Alpha study"]);
    expect(filterAndSortScreeningPapers(papers, "include", "", "saved", 2024).map((item) => item.title))
      .toEqual(["Alpha study"]);
    expect(filterAndSortScreeningPapers(papers, "all", "", "saved", "unknown").map((item) => item.title))
      .toEqual(["No date"]);
    expect(filterAndSortScreeningPapers(papers, "include", "", "saved", 2021)).toEqual([]);
  });

  it("sorts by title and publication year while keeping missing years last", () => {
    expect(filterAndSortScreeningPapers(papers, "all", "", "title").map((item) => item.title))
      .toEqual(["Alpha study", "No date", "Zebra study"]);
    expect(filterAndSortScreeningPapers(papers, "all", "", "year_desc").map((item) => item.title))
      .toEqual(["Alpha study", "Zebra study", "No date"]);
    expect(filterAndSortScreeningPapers(papers, "all", "", "year_asc").map((item) => item.title))
      .toEqual(["Zebra study", "Alpha study", "No date"]);
  });

  it("keeps pinned papers above unpinned papers for every sort order", () => {
    const mixed = [
      paper("Alpha unpinned", "include", 2024),
      paper("Zebra pinned", "include", 2021, "", true),
      paper("Beta pinned", "include", 2023, "", true),
      paper("No date unpinned", "include", null),
    ];

    expect(filterAndSortScreeningPapers(mixed, "all", "", "saved").map((item) => item.title))
      .toEqual(["Zebra pinned", "Beta pinned", "Alpha unpinned", "No date unpinned"]);
    expect(filterAndSortScreeningPapers(mixed, "all", "", "title").map((item) => item.title))
      .toEqual(["Beta pinned", "Zebra pinned", "Alpha unpinned", "No date unpinned"]);
    expect(filterAndSortScreeningPapers(mixed, "all", "", "year_desc").map((item) => item.title))
      .toEqual(["Beta pinned", "Zebra pinned", "Alpha unpinned", "No date unpinned"]);
  });

  it("flags differing reviewer outcomes or exclusion reasons, but not matching reviews", () => {
    const decision = (
      user_id: string,
      screening_status: PaperScreeningDecision["screening_status"],
      exclusion_reason: PaperScreeningDecision["exclusion_reason"] = null,
    ): PaperScreeningDecision => ({
      user_id,
      user_name: user_id,
      screening_status,
      exclusion_reason,
      screening_note: "",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    });

    expect(hasScreeningDisagreement([
      decision("one", "include"),
      decision("two", "include"),
    ])).toBe(false);
    expect(hasScreeningDisagreement([
      decision("one", "include"),
      decision("two", "exclude", "wrong_outcome"),
    ])).toBe(true);
    expect(hasScreeningDisagreement([
      decision("one", "exclude", "wrong_population"),
      decision("two", "exclude", "wrong_outcome"),
    ])).toBe(true);
    expect(exclusionReasonLabel("wrong_population")).toBe("Wrong population");
  });
});

describe("project adjudication undo", () => {
  const savedDecision = {
    screening_status: "exclude" as const,
    screening_note: "Outcome not measured",
    screening_exclusion_reason: "wrong_outcome" as const,
  };

  it("only allows undo while the saved status, note, and reason still match", () => {
    expect(matchesProjectAdjudication(savedDecision, savedDecision)).toBe(true);
    expect(matchesProjectAdjudication(
      { ...savedDecision, screening_status: "include" },
      savedDecision,
    )).toBe(false);
    expect(matchesProjectAdjudication(
      { ...savedDecision, screening_note: "Updated note" },
      savedDecision,
    )).toBe(false);
    expect(matchesProjectAdjudication(
      { ...savedDecision, screening_exclusion_reason: "wrong_population" },
      savedDecision,
    )).toBe(false);
  });
});
