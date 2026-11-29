import type { ScreeningSort } from "./literatureScreening";

export function paperListSortStorageKey(userId: string, projectId: string): string {
  return `fieldnotes:paper-list-sort:${userId}:${projectId}`;
}

export function parseRememberedPaperListSort(value: string | null): ScreeningSort | null {
  switch (value) {
    case "saved":
    case "title":
    case "year_desc":
    case "year_asc":
      return value;
    default:
      return null;
  }
}

export function readRememberedPaperListSort(
  storage: Pick<Storage, "getItem">,
  userId: string,
  projectId: string,
): ScreeningSort | null {
  return parseRememberedPaperListSort(
    storage.getItem(paperListSortStorageKey(userId, projectId)),
  );
}

export function rememberPaperListSort(
  storage: Pick<Storage, "setItem">,
  userId: string,
  projectId: string,
  sort: ScreeningSort,
): void {
  storage.setItem(paperListSortStorageKey(userId, projectId), sort);
}
