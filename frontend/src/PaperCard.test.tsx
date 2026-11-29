import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaperCard } from "./App";
import type { Paper } from "./types";

const paper: Paper = {
  paper_id: "paper-1",
  external_paper_id: "external-1",
  api_provider: "openalex",
  title: "A paper about compact literature lists",
  abstract: "abstract ".repeat(80),
  publication_year: 2025,
  doi: "10.1234/example",
  paper_url: null,
  venue: "Research Journal",
  citation_count: 12,
  authors: [],
  saved: true,
  screening_status: "include",
  screening_note: "",
  screening_exclusion_reason: null,
  screening_decisions: [],
  screening_assignments: [],
  screening_disagreement: false,
  tags: [],
  metadata: {},
};

describe("PaperCard compact view", () => {
  it("keeps abstracts expandable and saved-paper screening details accessible", () => {
    const markup = renderToStaticMarkup(
      <PaperCard paper={paper} saved compact canEditProject canCommentOnProject />,
    );

    expect(markup).toContain('class="paper-card paper-card-compact"');
    expect(markup).toContain('class="paper-abstract-preview-compact"');
    expect(markup).toContain(">Read more</button>");
    expect(markup).toContain(
      '<details class="screening-review-workspace paper-screening-details">',
    );
    expect(markup).toContain("<summary>Screening and reviewer details</summary>");
    expect(markup).toContain("Project adjudication");
  });

  it("keeps screening details open in the comfortable view", () => {
    const markup = renderToStaticMarkup(
      <PaperCard paper={paper} saved canEditProject canCommentOnProject />,
    );

    expect(markup).toContain('class="paper-card"');
    expect(markup).toContain(
      '<details class="screening-review-workspace paper-screening-details" open="">',
    );
    expect(markup).not.toContain("paper-abstract-preview-compact");
  });

  it("does not clamp a short abstract without an expansion control", () => {
    const shortAbstract = "short abstract ".repeat(20);
    const markup = renderToStaticMarkup(
      <PaperCard
        paper={{ ...paper, abstract: shortAbstract }}
        compact
        canEditProject
        canCommentOnProject
      />,
    );

    expect(markup).toContain(shortAbstract.trim());
    expect(markup).not.toContain("paper-abstract-preview-compact");
    expect(markup).not.toContain(">Read more</button>");
  });
});
