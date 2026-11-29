export interface TextMatchRange {
  start: number;
  end: number;
}

export function moveTextMatchIndex(current: number, direction: -1 | 1, matchCount: number): number {
  if (matchCount < 1) return 0;
  return (current % matchCount + direction + matchCount) % matchCount;
}

export function findDocumentTextMatches(text: string, searchTerm: string): TextMatchRange[] {
  const query = searchTerm.trim().toLowerCase();
  if (!query) return [];

  const normalizedText = text.toLowerCase();
  const sourceIndexByNormalizedOffset = new Uint32Array(normalizedText.length);
  let normalizedOffset = 0;
  let sourceIndex = 0;

  for (const character of text) {
    const normalizedLength = character.toLowerCase().length;
    sourceIndexByNormalizedOffset.fill(
      sourceIndex,
      normalizedOffset,
      normalizedOffset + normalizedLength,
    );
    normalizedOffset += normalizedLength;
    sourceIndex += 1;
  }

  const matches: TextMatchRange[] = [];
  let searchFrom = 0;
  while (true) {
    const matchIndex = normalizedText.indexOf(query, searchFrom);
    if (matchIndex === -1) break;
    matches.push({
      start: sourceIndexByNormalizedOffset[matchIndex],
      end: sourceIndexByNormalizedOffset[matchIndex + query.length - 1] + 1,
    });
    searchFrom = matchIndex + 1;
  }

  return matches;
}
