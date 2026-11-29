import type { Source } from "./types";

export function formatAnswerPassageWithSources(
  selectedText: string,
  sources: Source[],
): string | null {
  const passage = selectedText.trim();
  const citationNumbers = [...passage.matchAll(/\[S(\d+)\]/g)]
    .map((match) => Number(match[1]));
  const uniqueCitationNumbers = [...new Set(citationNumbers)];

  if (
    !passage.replace(/\[S\d+\]/g, "").trim()
    || !uniqueCitationNumbers.length
    || uniqueCitationNumbers.some((number) =>
      !Number.isSafeInteger(number) || number < 1 || number > sources.length
    )
  ) return null;

  const references = uniqueCitationNumbers.map((number) => {
    const source = sources[number - 1];
    const page = source.page_number === null ? "" : ` (p. ${source.page_number})`;
    const url = source.paper_url?.trim();
    return `[S${number}] ${source.title.trim()}${page}${url ? ` — ${url}` : ""}`;
  });

  return `${passage}\n\nSources:\n${references.join("\n")}`;
}
