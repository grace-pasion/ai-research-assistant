import type { Notification } from "./types";
import type { ProjectSectionView } from "./globalShortcuts";

export type NotificationDestination =
  | {
    kind: "project";
    projectId: string;
    section: ProjectSectionView;
    label: string;
  }
  | {
    kind: "conversation";
    colleagueId: string;
    label: string;
  };

export function getNotificationDestination(
  notification: Notification,
): NotificationDestination | null {
  if (notification.kind === "message") {
    return notification.actor_id
      ? {
        kind: "conversation",
        colleagueId: notification.actor_id,
        label: "Open conversation",
      }
      : null;
  }

  if (!notification.project_id) return null;

  switch (notification.kind) {
    case "project_invitation":
      return notification.invitation_status === "accepted"
        ? {
          kind: "project",
          projectId: notification.project_id,
          section: "home",
          label: "Open project",
        }
        : null;
    case "invitation_response":
      return {
        kind: "project",
        projectId: notification.project_id,
        section: "home",
        label: "Open project",
      };
    case "saved_search_alert":
      return {
        kind: "project",
        projectId: notification.project_id,
        section: "papers",
        label: "Open literature",
      };
    case "annotation_mention":
      return {
        kind: "project",
        projectId: notification.project_id,
        section: "notes",
        label: "Open project notes",
      };
    case "task_assigned":
      return {
        kind: "project",
        projectId: notification.project_id,
        section: "notes",
        label: "Open project tasks",
      };
  }
}
