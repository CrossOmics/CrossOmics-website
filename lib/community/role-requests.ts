export type RequestedRole = "tool_maintainer" | "platform_admin";
export type RoleRequest = {
  id: string; role: RequestedRole; toolId: string | null; toolName: string | null;
  applicantName: string; reason: string; status: "pending" | "reviewed" | "declined";
  createdAt: string; reviewerName: string | null; response: string | null;
  reviewedAt: string | null; responseReadAt: string | null;
};
export type RoleRequestList = { items: RoleRequest[]; total: number; page: number; hasMore: boolean; canReviewRequests: boolean };
export type RoleRequestDetail = { request: RoleRequest & { contributorId: string }; canReview: boolean; viewerIsApplicant: boolean; hasRequestedRole: boolean };
export const roleName = (role: RequestedRole) => role === "platform_admin" ? "Platform administrator" : "Tool maintainer";
export const roleRequestStatus = { pending: "Pending review", reviewed: "Proceed with role workflow", declined: "Declined" };

export type ReviewedRequestCandidate = { requestId: string; id: string; name: string };
export function maintainerRequestCandidate(detail: RoleRequestDetail, toolId: string): ReviewedRequestCandidate | null {
  const request = detail.request;
  if (detail.viewerIsApplicant || detail.hasRequestedRole || request.status !== "reviewed" || request.role !== "tool_maintainer" ||
    request.toolId !== toolId || !request.contributorId || !request.applicantName) return null;
  const name = request.applicantName.slice(0,100).replace(/[\uD800-\uDBFF]$/, "");
  return { requestId: request.id, id: request.contributorId, name };
}
