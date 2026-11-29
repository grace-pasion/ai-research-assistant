import type { ProjectCollaborator } from "./types";

type ProjectRole = ProjectCollaborator["role"];

const ROLE_LABELS: Record<ProjectRole, string> = {
  owner: "Owner",
  read: "Reader",
  comment: "Commenter",
  edit: "Editor",
};

export function projectRoleLabel(role: ProjectRole): string {
  return ROLE_LABELS[role];
}
