import type { Project } from "./types";

export function filterProjectsByName<T extends Pick<Project, "project_name">>(
  projects: T[],
  query: string,
): T[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return projects;

  return projects.filter((project) =>
    project.project_name.toLowerCase().includes(normalizedQuery),
  );
}
