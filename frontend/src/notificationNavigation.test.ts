import { describe, expect, it } from "vitest";
import { getNotificationDestination } from "./notificationNavigation";
import type { Notification } from "./types";

const baseNotification: Notification = {
  notification_id: "notification-1",
  kind: "project_invitation",
  details: {},
  actor_id: "colleague-1",
  actor_name: "Colleague",
  actor_username: "colleague",
  actor_email: "colleague@example.com",
  project_id: "project-1",
  project_name: "Study",
  invitation_id: "invitation-1",
  invitation_status: "pending",
  invitation_role: "edit",
  message_id: null,
  created_at: "2026-01-01T00:00:00Z",
  read_at: null,
};

function notification(overrides: Partial<Notification>): Notification {
  return { ...baseNotification, ...overrides };
}

describe("getNotificationDestination", () => {
  it("only links an invitation to the project after it has been accepted", () => {
    expect(getNotificationDestination(notification({ invitation_status: "pending" }))).toBeNull();
    expect(getNotificationDestination(notification({ invitation_status: "accepted" }))).toEqual({
      kind: "project",
      projectId: "project-1",
      section: "home",
      label: "Open project",
    });
  });

  it("routes project notifications to their relevant project section", () => {
    expect(getNotificationDestination(notification({
      kind: "invitation_response",
      invitation_status: "declined",
    }))).toMatchObject({ kind: "project", section: "home" });
    expect(getNotificationDestination(notification({ kind: "saved_search_alert" }))).toMatchObject({
      kind: "project",
      projectId: "project-1",
      section: "papers",
      label: "Open literature",
    });
    expect(getNotificationDestination(notification({ kind: "annotation_mention" }))).toMatchObject({
      kind: "project",
      section: "notes",
      label: "Open project notes",
    });
    expect(getNotificationDestination(notification({ kind: "task_assigned" }))).toMatchObject({
      kind: "project",
      section: "notes",
      label: "Open project tasks",
    });
  });

  it("routes message notifications to the sender's conversation", () => {
    expect(getNotificationDestination(notification({
      kind: "message",
      project_id: null,
    }))).toEqual({
      kind: "conversation",
      colleagueId: "colleague-1",
      label: "Open conversation",
    });
  });

  it("does not create project links when a notification lacks a project", () => {
    expect(getNotificationDestination(notification({
      kind: "saved_search_alert",
      project_id: null,
    }))).toBeNull();
  });
});
