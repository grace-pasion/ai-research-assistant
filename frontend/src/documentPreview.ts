export const DOCUMENT_TEXT_PREVIEW_BYTE_LIMIT = 16 * 1024;
export const DOCUMENT_TEXT_PREVIEW_CHARACTER_LIMIT = 2_000;

export type DocumentPreviewKind = "pdf" | "text" | "unsupported";

export function getDocumentPreviewKind(file: Pick<File, "name" | "type">): DocumentPreviewKind {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "pdf" || file.type === "application/pdf") return "pdf";
  if (extension === "txt" || extension === "md" || file.type.startsWith("text/")) return "text";
  return "unsupported";
}

export async function readDocumentTextPreview(
  file: Pick<File, "size" | "slice">,
): Promise<{ text: string; truncated: boolean }> {
  const content = await file.slice(0, DOCUMENT_TEXT_PREVIEW_BYTE_LIMIT).text();
  const characters = Array.from(content);
  const truncated = file.size > DOCUMENT_TEXT_PREVIEW_BYTE_LIMIT
    || characters.length > DOCUMENT_TEXT_PREVIEW_CHARACTER_LIMIT;
  if (truncated && characters.at(-1) === "\uFFFD") characters.pop();

  return {
    text: characters.slice(0, DOCUMENT_TEXT_PREVIEW_CHARACTER_LIMIT).join(""),
    truncated,
  };
}
