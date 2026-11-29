import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SourceSummaryDialog } from "./SourceSummaryDialog";

function renderDialog(overrides: Partial<Parameters<typeof SourceSummaryDialog>[0]> = {}) {
  return renderToStaticMarkup(
    <SourceSummaryDialog
      title="A source"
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

  it("does not offer the note action while loading, after an error, or without comment access", () => {
    expect(renderDialog({ loading: true })).not.toContain("Copy to notes");
    expect(renderDialog({ error: "Summary unavailable." })).not.toContain("Copy to notes");
    expect(renderDialog({ canCopyToNotes: false })).not.toContain("Copy to notes");
    expect(renderDialog({ summary: "  " })).not.toContain("Copy to notes");
  });
});
