export interface TextMatchRange {
  start: number;
  end: number;
}

export interface DocumentTextSegment {
  text: string;
  matched: boolean;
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

export function segmentDocumentTextForSearch(text: string, searchTerm: string): DocumentTextSegment[] {
  const characters = Array.from(text);
  if (!characters.length) return [];

  const matches = findDocumentTextMatches(text, searchTerm)
    .sort((left, right) => left.start - right.start || left.end - right.end);
  const segments: DocumentTextSegment[] = [];
  let cursor = 0;

  function append(start: number, end: number, matched: boolean) {
    if (start >= end) return;
    const value = characters.slice(start, end).join("");
    const previous = segments[segments.length - 1];
    if (previous?.matched === matched) previous.text += value;
    else segments.push({ text: value, matched });
  }

  matches.forEach(({ start, end }) => {
    const matchStart = Math.max(0, Math.min(characters.length, start));
    const matchEnd = Math.max(matchStart, Math.min(characters.length, end));
    if (matchEnd <= cursor) return;
    if (matchStart > cursor) append(cursor, matchStart, false);
    append(Math.max(cursor, matchStart), matchEnd, true);
    cursor = matchEnd;
  });

  append(cursor, characters.length, false);
  return segments;
}
