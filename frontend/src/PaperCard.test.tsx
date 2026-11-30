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
  is_pinned: false,
  has_imported_full_text: false,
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
  it("offers a combined title-and-citation copy action", () => {
    const markup = renderToStaticMarkup(
      <PaperCard paper={paper} saved canEditProject canCommentOnProject />,
    );

    expect(markup).toContain("Copy title + citation</button>");
  });

  it("gently identifies missing citation details without blocking paper actions", () => {
    const incompleteMarkup = renderToStaticMarkup(
      <PaperCard paper={paper} saved canEditProject canCommentOnProject />,
    );
    const completeMarkup = renderToStaticMarkup(
      <PaperCard
        paper={{
          ...paper,
          authors: [{ author_id: "author-1", author_name: "Jane Smith" }],
        }}
        saved
        canEditProject
        canCommentOnProject
      />,
    );

    expect(incompleteMarkup).toContain("Citation details may be incomplete. Missing: authors.");
    expect(incompleteMarkup).toContain("Copy citation</button>");
    expect(incompleteMarkup).not.toContain('role="alert"');
    expect(completeMarkup).not.toContain("paper-citation-warning");
  });

  it("shows full-text availability only on saved paper cards", () => {
    const abstractOnlyMarkup = renderToStaticMarkup(
      <PaperCard paper={paper} saved canEditProject canCommentOnProject />,
    );
    const importedMarkup = renderToStaticMarkup(
      <PaperCard
        paper={{ ...paper, has_imported_full_text: true }}
        saved
        canEditProject
        canCommentOnProject
      />,
    );
    const unsavedMarkup = renderToStaticMarkup(
      <PaperCard
        paper={{ ...paper, has_imported_full_text: true }}
        canEditProject
        canCommentOnProject
      />,
    );

    expect(abstractOnlyMarkup).toContain("Abstract only");
    expect(importedMarkup).toContain("Full text imported");
    expect(unsavedMarkup).not.toContain("Full text imported");
    expect(unsavedMarkup).not.toContain("Abstract only");
  });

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

  it("keeps comfortable abstracts full-width and screening details collapsed by default", () => {
    const markup = renderToStaticMarkup(
      <PaperCard paper={paper} saved canEditProject canCommentOnProject />,
    );

    expect(markup).toContain('class="paper-card"');
    expect(markup).toContain(
      '<details class="screening-review-workspace paper-screening-details">',
    );
    expect(markup).toContain("<summary>Screening and reviewer details</summary>");
    expect(markup).not.toContain("paper-abstract-preview-compact");
  });

  it("shows the project decision and adjudication note together on saved cards", () => {
    const markup = renderToStaticMarkup(
      <PaperCard
        paper={{
          ...paper,
          screening_status: "exclude",
          screening_note: "Population criteria not met",
        }}
        saved
        compact
        canEditProject={false}
        canCommentOnProject={false}
      />,
    );
    const summary = markup.match(
      /<dl class="paper-screening-summary" aria-label="Project screening decision and note">[\s\S]*?<\/dl>/,
    )?.[0];

    expect(summary).toContain("<dd>Excluded</dd>");
    expect(summary).toContain("<dd>Population criteria not met</dd>");
  });

  it("shows an explicit empty-note value and omits the summary for unsaved papers", () => {
    const savedMarkup = renderToStaticMarkup(
      <PaperCard paper={paper} saved compact canEditProject={false} canCommentOnProject={false} />,
    );
    const unsavedMarkup = renderToStaticMarkup(
      <PaperCard paper={paper} compact canEditProject={false} canCommentOnProject={false} />,
    );

    expect(savedMarkup).toContain("<dd>No note recorded</dd>");
    expect(unsavedMarkup).not.toContain("paper-screening-summary");
  });

  it("offers project-scoped pin controls only when pinning is available", () => {
    const pin = async () => undefined;
    const unpinnedMarkup = renderToStaticMarkup(
      <PaperCard
        paper={paper}
        saved
        canEditProject
        canCommentOnProject
        onPinChange={pin}
      />,
    );
    const pinnedMarkup = renderToStaticMarkup(
      <PaperCard
        paper={{ ...paper, is_pinned: true }}
        saved
        canEditProject
        canCommentOnProject
        onPinChange={pin}
      />,
    );
    const unsavedMarkup = renderToStaticMarkup(
      <PaperCard paper={paper} canEditProject canCommentOnProject onPinChange={pin} />,
    );

    expect(unpinnedMarkup).toContain('aria-label="Pin A paper about compact literature lists"');
    expect(unpinnedMarkup).toContain('aria-pressed="false"');
    expect(pinnedMarkup).toContain('aria-label="Unpin A paper about compact literature lists"');
    expect(pinnedMarkup).toContain('aria-pressed="true"');
    expect(unsavedMarkup).not.toContain('aria-label="Pin A paper about compact literature lists"');
  });

  it("offers common exclusion reasons without removing the adjudication note", () => {
    const markup = renderToStaticMarkup(
      <PaperCard
        paper={{
          ...paper,
          screening_status: "exclude",
          screening_note: "Population criteria not met",
          screening_exclusion_reason: "wrong_population",
        }}
        saved
        canEditProject
        canCommentOnProject
      />,
    );

    expect(markup).toContain("Wrong population");
    expect(markup).toContain("Wrong intervention or exposure");
    expect(markup).toContain("Wrong outcome");
    expect(markup).toContain('aria-label="Adjudication note for A paper about compact literature lists"');
    expect(markup).toContain('placeholder="Optional note"');
    expect(markup).toContain('value="Population criteria not met"');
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
