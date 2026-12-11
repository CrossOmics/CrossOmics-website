import Link from "next/link";
import type { ReactNode } from "react";
import type { GovernanceProposal, GovernanceResponse, GovernanceTarget } from "@/lib/community/governance";
import { proposalActions } from "@/lib/community/governance";
import { httpsUrl } from "@/lib/community/https-url";
import GovernanceForms, { ProposalCommands } from "./GovernanceForms";
import GovernanceDisclosure from "./GovernanceDisclosure";
import type { ReviewedRequestCandidate } from "@/lib/community/role-requests";
import styles from "./governance.module.css";

function readableDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "Date unavailable";
}
function statusOf(proposal: GovernanceProposal) {
  return ["voting", "awaiting_acceptance"].includes(proposal.status) && Date.parse(proposal.expiresAt) <= Date.now() ? "expired" : proposal.status;
}
const statusLabels = { voting: "Awaiting votes", awaiting_acceptance: "Awaiting acceptance", effective: "Completed", superseded: "Superseded", expired: "Expired", rejected: "Rejected" };

function Target({ target }: { target: GovernanceTarget }) {
  const url = httpsUrl(target.repository);
  let repository = target.repository;
  if (url) {
    const parsed = new URL(url);
    repository = parsed.pathname.replace(/^\//, "").replace(/\/$/, "") || parsed.hostname;
  }
  return <div className={styles.target}>
    <span className={styles.targetKind}>{target.versionId ? "Fixed version" : "Repository"}</span>
    {url ? <a className={styles.targetLink} href={url}>{repository}</a> : <strong>{repository}</strong>}
    {target.label && <p>{target.label}</p>}
    {target.versionId && <details className={styles.recordDetails}><summary>Version details</summary>
      <dl><div><dt>Version</dt><dd>{target.versionId}</dd></div><div><dt>Fixed commit</dt><dd><code>{target.commit || "Not recorded"}</code></dd></div></dl>
    </details>}
  </div>;
}

function Proposal({ proposal, data, path }: { proposal: GovernanceProposal; data: GovernanceResponse; path: string }) {
  const status = statusOf(proposal);
  const titles = { invite: "Maintainer invitation", transfer: "Maintainer handoff", remove: "Remove a maintainer", add: "Add a maintainer" };
  return <li id={`proposal-${proposal.id}`}>
    <div className={styles.panelHeading}><h3>{titles[proposal.kind]}{proposal.candidate ? `: ${proposal.candidate.name}` : ""}</h3>
      <span className={`${styles.status} ${["voting", "awaiting_acceptance"].includes(status) ? styles.statusPending : ""}`}>{status === "voting" && proposal.approvalRule === "head" ? "Awaiting head approval" : statusLabels[status]}</span></div>
    <p className={styles.proposalReason}>{proposal.reason}</p>
    <dl className={styles.proposalMeta}><div><dt>Proposed by</dt><dd>{proposal.proposer.name}</dd></div><div><dt>Expires</dt><dd><time dateTime={proposal.expiresAt}>{readableDate(proposal.expiresAt)}</time></dd></div></dl>
    <div className={styles.proposalActions}>
      <ProposalCommands data={data} proposalId={proposal.id} />
      <details className={styles.recordDetails}><summary>Proposal details</summary>
        <p>{proposal.votes.length} of {proposal.required} approvals{proposal.approvalRule === "head" ? ", head maintainer approval required" : ""}.</p>
        <Link className="community-link" href={`${path}/events/${proposal.createdEventId}`}>View proposal record</Link>
        <p>Member snapshot v{proposal.membershipVersion}: {proposal.memberIds.join(", ") || "No members"}</p>
        {proposal.votes.length > 0 && <ul>{proposal.votes.map(vote => <li key={vote.actorId}><Link className="community-link" href={`${path}/events/${vote.eventId}`}>Approval by {vote.actorId}</Link></li>)}</ul>}
      </details>
    </div>
  </li>;
}

export default function GovernanceTeam({ data, path, signedIn, signInHref, reviews, reviewCount, requestCandidate }: {
  data: GovernanceResponse; path: string; signedIn: boolean; signInHref: string;
  reviews?: ReactNode; reviewCount?: number | null; requestCandidate?: ReviewedRequestCandidate | null;
}) {
  const { state, capabilities } = data;
  const active = state.proposals.filter(proposal => ["voting", "awaiting_acceptance"].includes(statusOf(proposal)));
  const history = state.proposals.filter(proposal => !["voting", "awaiting_acceptance"].includes(statusOf(proposal)));
  const canManage = capabilities.canManage || capabilities.isAdmin;
  const allActionable = active.length > 0 && active.every(proposal => {
    const actions = proposalActions(proposal, capabilities, state.membershipVersion);
    return actions.canVote || actions.canAccept;
  });
  return <div className={styles.teamWorkspace}>
    <div className={styles.taskLayout}>
      <div className={styles.taskMain}>
        <section aria-labelledby="proposals-title">
          <div className={styles.panelHeading}><h2 id="proposals-title">{allActionable ? "Needs your review" : "Open proposals"}</h2><span className={styles.count}>{active.length} pending</span></div>
          {active.length ? <ul className={`${styles.proposals} ${styles.taskProposals}`}>{active.map(proposal => <Proposal key={proposal.id} proposal={proposal} data={data} path={path} />)}</ul> : <p className={styles.emptyTasks}>No proposals or invitations need attention.</p>}
        </section>
        <div className={styles.taskQueues}>
          {reviews && <GovernanceDisclosure id="update-reviews" title="Update reviews" meta={reviewCount == null ? "Unavailable" : `${reviewCount} pending`} defaultOpen={Boolean(reviewCount)}>
            {reviews}
          </GovernanceDisclosure>}
          <GovernanceDisclosure title="Previous proposals" meta={`${history.length} recorded`}>
            {history.length ? <ul className={styles.proposals}>{history.map(proposal => <Proposal key={proposal.id} proposal={proposal} data={data} path={path} />)}</ul> : <p className={styles.quiet}>No previous proposals.</p>}
          </GovernanceDisclosure>
        </div>
      </div>
    <aside className={styles.roster} aria-labelledby="maintainers-title">
      <div className={styles.panelHeading}><h2 id="maintainers-title">Team <span className={styles.inlineCount}>{state.members.length}</span></h2></div>
      {state.members.length ? <ul className={styles.memberRows}>{state.members.map(member => {
        const github = member.credit.github && httpsUrl(`https://github.com/${encodeURIComponent(member.credit.github)}`);
        const profile = httpsUrl(member.credit.url);
        return <li key={member.actorId}>
          <div className={styles.memberIdentity}><strong>{member.name}</strong><span>{state.headMaintainerId === member.actorId ? "Head maintainer" : "Tool maintainer"}</span></div>
          <details className={styles.memberRecord}><summary>Details</summary><div>
            {github && <a className="community-link" href={github}>GitHub</a>}{profile && <a className="community-link" href={profile}>Profile</a>}
            <Link className="community-link" href={`${path}/events/${member.grantEventId}`}>View authority</Link>
            <p>Public record ID</p><code>{member.actorId}</code>
          </div></details>
        </li>;
      })}</ul> : <p className={styles.quiet}>No maintainers assigned yet. <Link className="community-link" href="/community/guide#maintainers">How to join</Link></p>}
      {canManage && <a className="community-link" href="#manage-governance">Manage team</a>}
    </aside>
    </div>
    <div className={styles.secondarySections}>
      {canManage && <GovernanceDisclosure id="manage-governance" title="Manage governance" meta="Team and recommendations" defaultOpen={Boolean(requestCandidate)}>
        <GovernanceForms key={requestCandidate?.requestId ?? "manual"} data={data} requestCandidate={requestCandidate} embedded />
      </GovernanceDisclosure>}
      <GovernanceDisclosure title="Recommendations" meta={`${state.recommendations.length} Maintainer Picks${state.adminPick ? ", platform endorsement" : ""}`}>
        <div className={styles.recommendationColumns}>
          <section><h3>Maintainer Picks</h3>{state.recommendations.length ? state.recommendations.map((target, index) => <Target key={index} target={target} />) : <p className={styles.quiet}>No Maintainer Picks yet.</p>}</section>
          <section><h3>Platform endorsement</h3>{state.adminPick ? <Target target={state.adminPick} /> : <p className={styles.quiet}>No platform endorsement.</p>}</section>
        </div>
        <p className={styles.quiet}>Repository recommendations do not cover future commits. Version recommendations apply to the recorded commit.</p>
      </GovernanceDisclosure>
      <GovernanceDisclosure title="Membership rules" meta={`Policy ${state.policyVersion}`}>
        <p>New maintainers need head approval or an administrator invitation, then accept before access begins. Administrators designate the head from existing maintainers.</p>
        <Link className="community-link" href="/community/guide#governance">Read the governance guide</Link>
        <dl className={styles.policyValues}><div><dt>Membership version</dt><dd>{state.membershipVersion}</dd></div><div><dt>Policy</dt><dd>{state.policyVersion}</dd></div><div><dt>State version</dt><dd>{state.version}</dd></div></dl>
      </GovernanceDisclosure>
    </div>
    {!signedIn && <aside className={styles.signInNotice}><p>Sign in to respond to an invitation or manage your tool.</p><Link className="community-primary" href={signInHref}>Sign in</Link></aside>}
  </div>;
}
