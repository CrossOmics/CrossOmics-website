import type { RequestedRole } from "./role-requests";
export type InvitationNotification = {
  id: string; kind: "invite" | "add" | "transfer"; toolId: string; toolName: string;
  senderName: string; reason: string; createdAt: string; expiresAt: string;
};
export type RoleNotification = {
  id: string; kind: "role_request" | "role_response"; role: RequestedRole;
  toolId: string | null; toolName: string | null; senderName: string; reason: string;
  createdAt: string; status: "pending" | "reviewed" | "declined";
};
export type HeadApprovalNotification = Omit<InvitationNotification, "kind"> & { kind: "head_approval" };
export type CommunityNotification = InvitationNotification | HeadApprovalNotification | RoleNotification;
export type NotificationInbox = { items: CommunityNotification[]; total: number; page: number; hasMore: boolean };
export function isNotificationInbox(value: unknown): value is NotificationInbox {
  if (!value || typeof value !== "object") return false;
  const data = value as NotificationInbox;
  return Number.isSafeInteger(data.total) && data.total >= 0 && Number.isInteger(data.page) && data.page >= 1 &&
    typeof data.hasMore === "boolean" && Array.isArray(data.items) && data.items.length <= 20 && data.items.every(item => {
      if (!item || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(item.id) ||
        ![item.senderName,item.reason].every(text => typeof text === "string") || typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt))) return false;
      if (item.kind === "role_request" || item.kind === "role_response") return ["tool_maintainer","platform_admin"].includes(item.role) &&
        ["pending","reviewed","declined"].includes(item.status) && (item.role === "platform_admin" ? item.toolId === null && item.toolName === null :
          typeof item.toolId === "string" && /^cp_[a-z0-9_]{1,61}$/.test(item.toolId) && typeof item.toolName === "string");
      return (isInvitationNotification(item) || item.kind === "head_approval") && typeof item.toolId === "string" && /^cp_[a-z0-9_]{1,61}$/.test(item.toolId) &&
        typeof item.toolName === "string" && typeof item.expiresAt === "string" && Number.isFinite(Date.parse(item.expiresAt));
    });
}
export function isInvitationNotification(item: CommunityNotification): item is InvitationNotification {
  return ["invite","add","transfer"].includes(item.kind);
}
export function invitationPath(item: Pick<InvitationNotification, "id" | "toolId">) {
  return `/community/catalog/${encodeURIComponent(item.toolId)}/governance?tab=team#proposal-${encodeURIComponent(item.id)}`;
}
export function notificationPath(item: CommunityNotification) {
  return isInvitationNotification(item) || item.kind === "head_approval" ? invitationPath(item) : `/community/account/role-requests/${item.id}`;
}
