import type { GovernanceEvent, GovernanceProposal, GovernanceState } from "./governance";

/** Presentation helpers for a single public governance event. They never change or infer permissions. */
export type LifecycleStepState = "done" | "current" | "upcoming" | "stopped";
export type LifecycleStep = { key: string; title: string; detail: string; state: LifecycleStepState };

const DAY = 86_400_000;
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });

export function formatGovernanceTime(iso: string) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return { date: iso, time: "", label: iso };
  const date = dateFormat.format(value), time = `${timeFormat.format(value)} UTC`;
  return { date, time, label: `${date} · ${time}` };
}

function isProposal(value: unknown): value is GovernanceProposal {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<GovernanceProposal>;
  return typeof item.id === "string" && typeof item.kind === "string" && typeof item.status === "string" &&
    typeof item.createdEventId === "string" && typeof item.expiresAt === "string" && Array.isArray(item.votes);
}

export type EventProposal = { proposal: GovernanceProposal; source: "current" | "recorded" };
export type NameLookup = (actorId: string | null | undefined) => string | null;

function recordedProposals(body: GovernanceEvent["body"]) {
  const { field, after } = body.change;
  if (field === "proposal" && isProposal(after)) return [after];
  if (field === "proposals" && Array.isArray(after)) return after.filter(isProposal);
  return [];
}

/**
 * Every proposal an event created or acted on, in recorded order. The current public state wins; the copy
 * recorded in the event is used only when the current state is unavailable, and is marked as such.
 */
export function eventProposals(body: GovernanceEvent["body"], state: GovernanceState | null): EventProposal[] {
  const recorded = recordedProposals(body);
  const ids = [...new Set([...recorded.map(proposal => proposal.createdEventId), ...body.references.filter(reference => reference.kind === "proposal").map(reference => reference.id)])];
  return ids.flatMap((id): EventProposal[] => {
    const current = state?.proposals.find(proposal => proposal.createdEventId === id);
    if (current) return [{ proposal: current, source: "current" }];
    const copy = recorded.find(proposal => proposal.createdEventId === id);
    return copy ? [{ proposal: copy, source: "recorded" }] : [];
  });
}

function findName(value: unknown, actorId: string, depth: number): string | null {
  if (depth > 6 || !value || typeof value !== "object") return null;
  if (Array.isArray(value)) { for (const item of value) { const found = findName(item, actorId, depth + 1); if (found) return found; } return null; }
  const item = value as Record<string, unknown>;
  if ((item.actorId === actorId || item.id === actorId) && typeof item.name === "string" && item.name.trim()) return item.name;
  for (const child of Object.values(item)) { const found = findName(child, actorId, depth + 1); if (found) return found; }
  return null;
}

/** Public names for public actor IDs: current members first, then names already published in these events. */
export function actorNames(state: GovernanceState | null, events: GovernanceEvent[]): NameLookup {
  return actorId => {
    if (!actorId) return null;
    const member = state?.members.find(item => item.actorId === actorId)?.name;
    if (member) return member;
    for (const event of events) {
      const found = findName(event.body.change.before, actorId, 0) ?? findName(event.body.change.after, actorId, 0);
      if (found) return found;
    }
    return null;
  };
}

export function proposalTitle(proposal: GovernanceProposal, names: NameLookup) {
  const candidate = proposal.candidate?.name ?? "a candidate";
  if (proposal.kind === "invite") return `Invitation for ${candidate}`;
  if (proposal.kind === "add") return `Proposal to add ${candidate}`;
  if (proposal.kind === "transfer") return `Handoff to ${candidate}`;
  return `Proposal to remove ${names(proposal.subjectId) ?? "a maintainer"}`;
}

function removedMembers(body: GovernanceEvent["body"]) {
  const { field, before, after } = body.change;
  if (field !== "members" || !Array.isArray(before) || !Array.isArray(after)) return [];
  const remaining = new Set(after.map(member => (member as { actorId?: string })?.actorId));
  return before.filter(member => !remaining.has((member as { actorId?: string })?.actorId)).map(member => (member as { name?: string })?.name).filter((name): name is string => typeof name === "string" && !!name);
}

export function eventHeadline(body: GovernanceEvent["body"], proposals: GovernanceProposal[], names: NameLookup, fallback: string) {
  if (["maintainer.invited", "proposal.created"].includes(body.action) && proposals.length === 1) return proposalTitle(proposals[0], names);
  if (body.action === "proposal.expired" && proposals.length) return proposals.length === 1 ? `${proposalTitle(proposals[0], names)} expired` : `${proposals.length} proposals expired`;
  if (["maintainer.left", "maintainer.revoked"].includes(body.action)) {
    const removed = removedMembers(body);
    if (removed.length === 1) return body.action === "maintainer.left" ? `${removed[0]} left the maintenance team` : `Access revoked for ${removed[0]}`;
  }
  return fallback;
}

function approvalTitle(proposal: GovernanceProposal) {
  if (proposal.approvalRule === "head") return "Head maintainer approval";
  if (proposal.approvalRule === "administrator") return "Administrator approval";
  return "Majority approval";
}

function stopReason(proposal: GovernanceProposal, expired: boolean) {
  if (proposal.status === "superseded") return "Superseded by a later team change";
  if (proposal.status === "rejected") return "Not approved";
  return expired ? `Expired on ${formatGovernanceTime(proposal.expiresAt).date}` : "Closed";
}

/** Steps a reader can follow from creation to effect. Status comes from the public record; nothing here grants access. */
export function proposalLifecycle(proposal: GovernanceProposal, now = Date.now()): LifecycleStep[] {
  const open = proposal.status === "voting" || proposal.status === "awaiting_acceptance";
  const expired = proposal.status === "expired" || (open && Date.parse(proposal.expiresAt) <= now);
  const stopped = expired || ["superseded", "rejected"].includes(proposal.status);
  const effective = proposal.status === "effective";
  const approved = proposal.votes.length >= proposal.required;
  const candidate = proposal.candidate?.name ?? "The candidate";
  const expiry = expiryText(proposal.expiresAt, now);
  const steps: LifecycleStep[] = [{
    key: "created",
    title: `${proposal.kind === "invite" ? "Invited" : "Proposed"} by ${proposal.proposer.name}`,
    detail: `${formatGovernanceTime(proposal.createdAt).label}${proposal.kind === "invite" ? " · administrator approval recorded" : ""}`,
    state: "done"
  }];
  if (proposal.kind !== "invite") {
    const tally = `${proposal.votes.length} of ${proposal.required} approvals`;
    steps.push(approved || effective
      ? { key: "approval", title: approvalTitle(proposal), detail: tally, state: "done" }
      : stopped ? { key: "approval", title: approvalTitle(proposal), detail: `${tally} · ${stopReason(proposal, expired)}`, state: "stopped" }
      : { key: "approval", title: `Waiting for ${approvalTitle(proposal).toLowerCase()}`, detail: `${tally} · ${expiry}`, state: "current" });
  }
  if (proposal.kind !== "remove") {
    const reachable = proposal.kind === "invite" || approved || effective;
    steps.push(effective
      ? { key: "acceptance", title: `${candidate} accepted`, detail: "Invitation accepted", state: "done" }
      : stopped && reachable ? { key: "acceptance", title: `${candidate} did not accept`, detail: stopReason(proposal, expired), state: "stopped" }
      : reachable ? { key: "acceptance", title: `Waiting for ${candidate} to accept`, detail: expiry, state: "current" }
      : { key: "acceptance", title: `${candidate} accepts`, detail: stopped ? "Not reached" : "After approval", state: "upcoming" });
  }
  const effect = proposal.kind === "remove" ? "Leaves the maintenance team" : proposal.kind === "transfer" ? "Takes over the maintainer role" : "Joins the maintenance team";
  steps.push({ key: "effect", title: effect, detail: effective ? "Change in effect" : stopped ? "No change was made" : proposal.kind === "remove" ? "After approval" : "Access starts after acceptance", state: effective ? "done" : stopped ? "stopped" : "upcoming" });
  return steps;
}

export function shortId(value: string, head = 8, tail = 5) {
  return value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value;
}

export type StatusTone = "pending" | "done" | "stopped" | "info" | "failed";

/** One short status for lists and cards, using the same expiry rule as the lifecycle steps. */
export function proposalStatus(proposal: GovernanceProposal, now = Date.now()): { label: string; tone: StatusTone } {
  const open = proposal.status === "voting" || proposal.status === "awaiting_acceptance";
  if (proposal.status === "expired" || (open && Date.parse(proposal.expiresAt) <= now)) return { label: "Expired", tone: "stopped" };
  if (proposal.status === "voting") return { label: proposal.approvalRule === "head" ? "Awaiting head approval" : proposal.approvalRule === "administrator" ? "Awaiting administrator" : "Awaiting votes", tone: "pending" };
  if (proposal.status === "awaiting_acceptance") return { label: "Awaiting acceptance", tone: "pending" };
  if (proposal.status === "effective") return { label: "Completed", tone: "done" };
  if (proposal.status === "superseded") return { label: "Superseded", tone: "stopped" };
  if (proposal.status === "rejected") return { label: "Rejected", tone: "stopped" };
  return { label: "Closed", tone: "stopped" };
}

/** "Expires Dec 18, 2026 · 7 days left", or "Expired on …" once the time has passed. */
export function expiryText(expiresAt: string, now = Date.now()) {
  const at = Date.parse(expiresAt), date = formatGovernanceTime(expiresAt).date;
  if (!Number.isFinite(at)) return `Expires ${date}`;
  if (at <= now) return `Expired on ${date}`;
  const days = Math.ceil((at - now) / DAY);
  return `Expires ${date} · ${days === 1 ? "1 day" : `${days} days`} left`;
}
