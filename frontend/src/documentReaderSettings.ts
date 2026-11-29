export const PDF_ZOOM_MIN = 50;
export const PDF_ZOOM_MAX = 200;
export const PDF_ZOOM_STEP = 25;

export const DOCUMENT_TEXT_SIZE_MIN = 10;
export const DOCUMENT_TEXT_SIZE_MAX = 24;
export const DOCUMENT_TEXT_SIZE_STEP = 2;
export const DOCUMENT_TEXT_SIZE_DEFAULT = 12;

function adjustScale(current: number, direction: -1 | 1, step: number, min: number, max: number) {
  return Math.min(max, Math.max(min, current + direction * step));
}

export function adjustPdfZoom(current: number, direction: -1 | 1): number {
  return adjustScale(current, direction, PDF_ZOOM_STEP, PDF_ZOOM_MIN, PDF_ZOOM_MAX);
}

export function adjustDocumentTextSize(current: number, direction: -1 | 1): number {
  return adjustScale(
    current,
    direction,
    DOCUMENT_TEXT_SIZE_STEP,
    DOCUMENT_TEXT_SIZE_MIN,
    DOCUMENT_TEXT_SIZE_MAX,
  );
}

export function buildDocumentPdfSource(
  pdfUrl: string,
  pageNumber: number | null,
  zoom: number,
): string {
  return `${pdfUrl}#page=${pageNumber ?? 1}&zoom=${zoom}`;
}
