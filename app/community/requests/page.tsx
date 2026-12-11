import type { Metadata } from "next";
import Link from "next/link";
import { bountyStatuses } from "@/lib/community/types";
import { communityBounties } from "@/lib/community/service";
import { BountyPager, BountyTags } from "./BountyMeta";
import { formatDay } from "@/lib/community/dates";

export const metadata: Metadata = { title: "Development requests" };

export default async function BountiesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const status = typeof params.status === "string" ? params.status : "";
  const { data, error } = await communityBounties({ q, status, page: params.page });
  return (
    <>
      <header className="community-heading">
        <h1>Development Requests</h1>
        <p>Submit development, maintenance or optimization needs for research software, or contribute your expertise to an existing request.</p>
        <div className="community-actions">
          <Link href="/community/requests/new" className="community-primary">Submit a Request</Link>
        </div>
      </header>
      <form className="community-search" action="/community/requests">
        <label>Search development requests<input type="search" name="q" maxLength={120} defaultValue={q} placeholder="Tool, workflow, or benchmark" /></label>
        <label>Status
          <select name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {Object.entries(bountyStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <button className="community-primary">Search</button>
        {(q || status) && <Link className="community-link" href="/community/requests">Clear filters</Link>}
      </form>
      {!data ? <p className="community-notice" role="status">{error}</p> : data.items.length === 0 ? (
        <p className="community-notice">{q || status ? "No requests match these filters." : "No one has posted a request yet."}</p>
      ) : (
        <>
          <ul className="community-bounty-list">
            {data.items.map((item) => (
              <li className="community-bounty-row" key={item.id}>
                <div>
                  <BountyTags item={item} />
                  <h2><Link href={`/community/requests/${item.id}`}>{item.title}</Link></h2>
                  <p>{item.description.length > 180 ? `${item.description.slice(0, 177)}…` : item.description}</p>
                </div>
                <div className="community-bounty-meta">
                  <span>{item.replyCount} {item.replyCount === 1 ? "reply" : "replies"}</span>
                  <time dateTime={item.createdAt}>{formatDay(item.createdAt)}</time>
                  {item.reward && <strong>{item.reward}</strong>}
                </div>
              </li>
            ))}
          </ul>
          <BountyPager route="/community/requests" filters={{ q, status }} {...data} />
        </>
      )}
    </>
  );
}
