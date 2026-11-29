import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PendingDocumentPreview } from "./PendingDocumentPreview";
import {
  DOCUMENT_TEXT_PREVIEW_BYTE_LIMIT,
  DOCUMENT_TEXT_PREVIEW_CHARACTER_LIMIT,
  getDocumentPreviewKind,
  readDocumentTextPreview,
} from "./documentPreview";

describe("document previews", () => {
  it("recognizes PDF and text formats while leaving DOCX to an explicit fallback", () => {
    expect(getDocumentPreviewKind({ name: "REPORT.PDF", type: "" })).toBe("pdf");
    expect(getDocumentPreviewKind({ name: "notes.md", type: "" })).toBe("text");
    expect(getDocumentPreviewKind({ name: "draft.txt", type: "text/plain" })).toBe("text");
    expect(getDocumentPreviewKind({
      name: "draft.docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    })).toBe("unsupported");
  });

  it("reads a bounded text excerpt and reports when it was truncated", async () => {
    const file = new File(["x".repeat(DOCUMENT_TEXT_PREVIEW_BYTE_LIMIT * 2)], "large.txt");
    const slice = vi.spyOn(file, "slice");

    const preview = await readDocumentTextPreview(file);

    expect(slice).toHaveBeenCalledWith(0, DOCUMENT_TEXT_PREVIEW_BYTE_LIMIT);
    expect(preview.text).toHaveLength(DOCUMENT_TEXT_PREVIEW_CHARACTER_LIMIT);
    expect(preview.truncated).toBe(true);
  });

  it("does not mark short text files as truncated", async () => {
    const preview = await readDocumentTextPreview(new File(["A short note."], "notes.md"));

    expect(preview).toEqual({ text: "A short note.", truncated: false });
  });

  it("keeps the preview closed until the user asks to inspect the file", () => {
    const markup = renderToStaticMarkup(
      <PendingDocumentPreview file={new File(["%PDF"], "paper.pdf", { type: "application/pdf" })} />,
    );

    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain(">Preview</button>");
    expect(markup).not.toContain("<iframe");
  });
});
