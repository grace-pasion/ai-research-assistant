import { describe, expect, it } from "vitest";
import {
  adjustDocumentTextSize,
  adjustPdfZoom,
  buildDocumentPdfSource,
  DOCUMENT_TEXT_SIZE_DEFAULT,
  DOCUMENT_TEXT_SIZE_MAX,
  DOCUMENT_TEXT_SIZE_MIN,
  normalizePdfPageNumber,
  parsePdfPageNumber,
  PDF_ZOOM_MAX,
  PDF_ZOOM_MIN,
} from "./documentReaderSettings";

describe("document reader display settings", () => {
  it("changes PDF zoom in bounded steps", () => {
    expect(adjustPdfZoom(100, 1)).toBe(125);
    expect(adjustPdfZoom(PDF_ZOOM_MAX, 1)).toBe(PDF_ZOOM_MAX);
    expect(adjustPdfZoom(PDF_ZOOM_MIN, -1)).toBe(PDF_ZOOM_MIN);
  });

  it("changes extracted text size in bounded steps", () => {
    expect(DOCUMENT_TEXT_SIZE_DEFAULT).toBe(12);
    expect(adjustDocumentTextSize(DOCUMENT_TEXT_SIZE_DEFAULT, 1)).toBe(14);
    expect(adjustDocumentTextSize(DOCUMENT_TEXT_SIZE_MAX, 1)).toBe(DOCUMENT_TEXT_SIZE_MAX);
    expect(adjustDocumentTextSize(DOCUMENT_TEXT_SIZE_MIN, -1)).toBe(DOCUMENT_TEXT_SIZE_MIN);
  });

  it("keeps the requested PDF page when zoom changes", () => {
    expect(buildDocumentPdfSource("blob:document", 4, 125))
      .toBe("blob:document#page=4&zoom=125");
    expect(buildDocumentPdfSource("blob:document", null, 100))
      .toBe("blob:document#page=1&zoom=100");
  });

  it("normalizes citation page numbers to a valid one-based page", () => {
    expect(normalizePdfPageNumber(4)).toBe(4);
    expect(normalizePdfPageNumber(null)).toBe(1);
    expect(normalizePdfPageNumber(0)).toBe(1);
    expect(normalizePdfPageNumber(-2)).toBe(1);
    expect(normalizePdfPageNumber(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it("accepts only positive whole PDF page numbers", () => {
    expect(parsePdfPageNumber("12")).toBe(12);
    expect(parsePdfPageNumber(" 2.0 ")).toBe(2);
    expect(parsePdfPageNumber("")).toBeNull();
    expect(parsePdfPageNumber("0")).toBeNull();
    expect(parsePdfPageNumber("-1")).toBeNull();
    expect(parsePdfPageNumber("1.5")).toBeNull();
    expect(parsePdfPageNumber("1e3")).toBeNull();
    expect(parsePdfPageNumber("9007199254740992")).toBeNull();
  });
});
