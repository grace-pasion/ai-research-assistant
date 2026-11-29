import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SourceSummaryDialog } from "./SourceSummaryDialog";

function renderDialog(overrides: Partial<Parameters<typeof SourceSummaryDialog>[0]> = {}) {
  return renderToStaticMarkup(
    <SourceSummaryDialog
      title="A source"
      sourceBasis="document_text"
      summary="A concise summary."
      cached={false}
      loading={false}
      error=""
      canCopyToNotes
      onCopyToNotes={vi.fn()}
      onClose={vi.fn()}
      {...overrides}
    />,
  );
}

describe("source summary dialog", () => {
  it("offers copying a completed summary into a source-linked note draft", () => {
    const markup = renderDialog();

    expect(markup).toContain("A concise summary.");
    expect(markup).toContain("Copy to notes");
  });

  it("identifies whether a paper summary uses its abstract or imported full text", () => {
    expect(renderDialog({ sourceBasis: "paper_abstract" }))
      .toContain("Source used: paper abstract");
    expect(renderDialog({ sourceBasis: "paper_full_text" }))
      .toContain("Source used: imported full text");
    expect(renderDialog({ sourceBasis: null })).not.toContain("Summary source");
  });

  it("does not offer the note action while loading, after an error, or without comment access", () => {
    expect(renderDialog({ loading: true })).not.toContain("Copy to notes");
    expect(renderDialog({ loading: true })).not.toContain("Summary source");
    expect(renderDialog({ error: "Summary unavailable." })).not.toContain("Copy to notes");
    expect(renderDialog({ error: "Summary unavailable." })).not.toContain("Summary source");
    expect(renderDialog({ canCopyToNotes: false })).not.toContain("Copy to notes");
    expect(renderDialog({ summary: "  " })).not.toContain("Copy to notes");
  });
});
