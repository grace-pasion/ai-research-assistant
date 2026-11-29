import type { Paper } from "./types";

export type LiteratureResultSort = "relevance" | "year_desc" | "citation_count_desc";

function getSortValue(paper: Paper, sort: Exclude<LiteratureResultSort, "relevance">): number | null {
  if (sort === "year_desc") {
    const year = paper.publication_year;
    return year !== null && Number.isSafeInteger(year) && year > 0 ? year : null;
  }

  const citationCount = paper.citation_count;
  return citationCount !== null
    && Number.isSafeInteger(citationCount)
    && citationCount >= 0
    ? citationCount
    : null;
}

export function sortLiteratureSearchResults(
  papers: Paper[],
  sort: LiteratureResultSort,
): Paper[] {
  if (sort === "relevance") return [...papers];

  return papers
    .map((paper, relevanceIndex) => ({ paper, relevanceIndex, value: getSortValue(paper, sort) }))
    .sort((left, right) => {
      if (left.value === null) return right.value === null
        ? left.relevanceIndex - right.relevanceIndex
        : 1;
      if (right.value === null) return -1;
      return right.value - left.value || left.relevanceIndex - right.relevanceIndex;
    })
    .map(({ paper }) => paper);
}
