import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/community/account";
import { myNotifications } from "@/lib/community/service";
import { isInvitationNotification, notificationPath } from "@/lib/community/notifications";
import { AccountUnavailable } from "../AccountFrame";
import InboxRefresh from "./InboxRefresh";
import StatusPill from "../../StatusPill";
import { expiryText } from "@/lib/community/governance-lifecycle";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

const path = "/community/account/notifications";
const date = (value: string) => new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short"
}).format(new Date(value));

export default async function Notifications({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: requestedPage } = await searchParams;
  const valid = requestedPage === undefined || /^\d{1,4}$/.test(requestedPage) && Number(requestedPage) >= 1;
  const page = valid ? Number(requestedPage || 1) : 1;
  const { session } = await requireAccount(valid && page > 1 ? `${path}?page=${page}` : path);
  if (!session?.contributor) return <AccountUnavailable />;
  const inbox = valid && session.registryV2Enabled ? await myNotifications(page) : null;
  return <>
    <InboxRefresh />
    <header className="community-heading community-account-heading"><h1>Notifications</h1><p>Approve maintainer additions, respond to invitations, review role requests and read replies to your applications.</p></header>
    {!valid ? <p className="community-notice">Choose a valid page. <Link href={path}>Back to notifications</Link></p> :
      !inbox ? <div className="community-notice" role="status"><p>Notifications are temporarily unavailable. Try refreshing this page.</p><Link href={page > 1 ? `${path}?page=${page}` : path}>Try again</Link></div> : <>
        <div className="community-inbox-heading"><h2>Needs attention</h2><span>{inbox.total} {inbox.total === 1 ? "item" : "items"}</span></div>
        {inbox.items.length ? <ul className="community-invitation-list">{inbox.items.map(item => {
          const headApproval = item.kind === "head_approval";
          const invitation = isInvitationNotification(item) || headApproval ? item : null;
          const title = invitation ? invitation.toolName : "role" in item && item.role === "platform_admin" ? "Platform administrator request" : `Maintainer request: ${item.toolName}`;
          const category = headApproval ? "Head approval needed" : invitation ? "Maintainer invitation" : item.kind === "role_request" ? "Role request" : "Role request response";
          return <li key={`${item.kind}-${item.id}`}>
          <article className="community-invitation" aria-labelledby={`notification-${item.kind}-${item.id}`}>
            <span className="community-invitation-avatar" aria-hidden="true">{[...title][0]}</span>
            <div className="community-invitation-body"><p className="community-invitation-kind">{category}</p>
              {invitation && <p className="community-invitation-status"><StatusPill label={Date.parse(invitation.expiresAt) <= Date.now() ? "Expired" : headApproval ? "Awaiting your approval" : "Awaiting your acceptance"} tone={Date.parse(invitation.expiresAt) <= Date.now() ? "stopped" : "pending"} /></p>}
              <h3 id={`notification-${item.kind}-${item.id}`}>{title}</h3><p>{item.senderName}{headApproval ? " proposed a new maintainer for your approval." : invitation ? " invited you to join the maintenance team." : item.kind === "role_request" ? " submitted a role request for review." : " responded to your role request."}</p>
              <p className="community-invitation-reason">{item.reason}</p>
              <p className="community-invitation-dates">Received <time dateTime={item.createdAt}>{date(item.createdAt)}</time>{invitation && <><br /><time dateTime={invitation.expiresAt}>{expiryText(invitation.expiresAt)}</time></>}</p>
            </div>
            <Link className="community-secondary" href={notificationPath(item)}>{headApproval ? "Review proposal" : invitation ? "View invitation" : item.kind === "role_request" ? "Review request" : "View response"}</Link>
          </article>
        </li>;})}</ul> : <div className="community-inbox-empty"><h3>{inbox.total ? "No notifications on this page" : "No notifications need attention"}</h3>
          <p>{inbox.total ? "Your notifications are on an earlier page." : "Invitations, role requests for you to review and unread replies to your applications appear here."}</p>
          {page > 1 && <Link href={path}>Back to first page</Link>}</div>}
        {(page > 1 || inbox.hasMore) && <nav className="community-inbox-pagination" aria-label="Notification pages">
          {page > 1 && <Link className="community-secondary" href={page === 2 ? path : `${path}?page=${page - 1}`}>Previous</Link>}
          <span>Page {page}</span>{inbox.hasMore && <Link className="community-secondary" href={`${path}?page=${page + 1}`}>Next</Link>}
        </nav>}
      </>}
  </>;
}
