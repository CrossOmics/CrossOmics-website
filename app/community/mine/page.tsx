import type { Metadata } from "next";
import { communityContributions, communitySession, personalContributions } from "@/lib/community/service";
import ContributionList, { ContributionPager } from "../ContributionList";
import { redirect } from "next/navigation";
import { communitySignInPath } from "@/lib/community/return-path";
import AccountFrame from "../account/AccountFrame";
import Link from "next/link";
import ContributorSections, { profileSections, type ProfilePages } from "../ContributorSections";

export const metadata: Metadata = { title: "My contributions", robots: { index: false } };

export default async function MyHistory({ searchParams }: { searchParams: Promise<{
  login?: string; page?: string; section?: string; maintainedPage?: string; originalPage?: string; updatePage?: string;
}> }) {
  const query = await searchParams;
  const session = await communitySession();
  const contributor = session?.contributor;
  const pages: ProfilePages = { maintained: query.maintainedPage, original: query.originalPage, update: query.updatePage };
  // Keep pagination in old personal bookmarks without splitting the profile into routes.
  if (query.page) {
    const legacy = query.section === "maintained" ? "maintained" : query.section === "updates" ? "update" : "original";
    pages[legacy] ??= query.page;
  }
  const returnQuery = new URLSearchParams();
  for (const { key } of profileSections) if (pages[key] && /^\d{1,4}$/.test(pages[key]!)) returnQuery.set(key + "Page", pages[key]!);
  if (!contributor) redirect(communitySignInPath(`/community/mine${returnQuery.size ? `?${returnQuery}` : ""}`, query.login));
  const [maintained, original, update] = session.registryV2Enabled
    ? await Promise.all(profileSections.map(({key}) => personalContributions(key, pages[key]))) : [null, null, null];
  const history = !session.registryV2Enabled ? await communityContributions({ page: query.page, mine: true }) : null;
  return <AccountFrame>
    <header className="community-heading"><h1>My Contributions</h1>
      <p>Your community profile: tools you maintain, originals you submitted and contributions to existing tools.</p>
      <div className="community-actions"><span className="community-tag community-tag-neutral">{session.canManageRegistry ? "Super Administrator" : maintained?.total ? "Tool Maintainer" : "Community Member"}</span>
        <Link className="community-secondary" href="/community/registry/submissions">My Tool Submissions</Link>
        {session.canManageRegistry && <Link className="community-primary" href="/community/admin">Admin Dashboard</Link>}
        <form method="post" action="/api/community/auth/logout"><button className="community-secondary">Sign out</button></form>
      </div>
    </header>
    <ContributorSections route="/community/mine" pages={pages} sections={{maintained, original, update}} mine />
    {history && <section className="community-section"><h2>Existing contribution records</h2><ContributionList items={history.items} mine /><ContributionPager route="/community/mine" {...history} /></section>}
    <p className="community-account-settings-link">Manage your name in <Link className="community-link" href="/community/account/settings">Profile settings</Link> and your login in <Link className="community-link" href="/community/account/security">Sign-in & access</Link>.</p>
  </AccountFrame>;
}
