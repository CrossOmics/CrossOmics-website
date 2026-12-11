import { formatDay } from "@/lib/community/dates";
import Link from "next/link";
import type { Contribution } from "@/lib/community/types";
import { impactMetrics, subjectKinds } from "@/lib/community/types";
import { httpsUrl } from "@/lib/community/https-url";
import { toolTypeLabel } from "@/lib/community/tool-types";
import { memberLabel, publicLogin } from "@/lib/community/names";
import ImpactForm from "./mine/ImpactForm";

export default function ContributionList({ items, mine = false }: { items: Contribution[]; mine?: boolean }) {
  if (!items.length) return (
    <div className="community-notice">
      <h2>{mine ? "Your history is empty" : "No contributions to show"}</h2>
      <p>{mine ? "Submit a contribution to start your history." : "A contribution appears here when someone publishes it."}</p>
      <Link href="/community/submit" className="community-link">Submit a Contribution</Link>
    </div>
  );
  return (
    <ul className="community-record-list">
      {items.map((item) => {
        const project = httpsUrl(item.projectUrl);
        const evidence = httpsUrl(item.evidenceUrl);
        const name = memberLabel(item.contributor.name, item.contributor.login);
        const login = publicLogin(item.contributor.login);
        const memberHref = item.contributor.slug && /^contributor_[a-f0-9]{64}$/.test(item.contributor.slug)
          ? `/community/contributors/${item.contributor.slug}` : login || item.contributor.name ? "/community/contributors?" + new URLSearchParams({q:login || name}) : null;
        const [lead, more] = summaryParts(item.summary);
        return (
          <li key={item.id} className="community-record" id={`contribution-${item.id}`}>
            <div className="community-actions">
              <span className="community-tag">{toolTypeLabel(item.type)}</span>
              <span className="community-tag community-tag-neutral">{item.projectScope === "commons" ? "BioCode Commons" : "External"}</span>
            </div>
            <h3>{item.catalogId ? <Link href={`/community/catalog/${item.catalogId}`}>{item.subjectName}</Link> : item.subjectName}</h3>
            <p className="community-record-meta">
              {subjectKinds[item.subjectKind]} · {memberHref ? <Link href={memberHref}>{name}</Link> : name} · <time dateTime={item.occurredOn}>{formatDay(item.occurredOn)}</time> · via {item.channel === "gardener" ? "Gardener" : "Web"}
            </p>
            <p className="community-record-copy">{lead}</p>
            {more && <details className="community-record-more"><summary>Show full description</summary><p className="community-record-copy">{more}</p></details>}
            <div className="community-actions">
              {evidence && <a className="community-link" href={evidence}>Verification <span aria-hidden>↗</span></a>}
              {project && <a className="community-link" href={project}>Source repository <span aria-hidden>↗</span></a>}
            </div>
            <div className="community-impact">
              <h4>Reported impact</h4>
              {item.impact.length === 0 ? <p>Data unavailable</p> : (
                <ul>{item.impact.map(({ metric, value, evidenceUrl, observedAt }) => {
                  const url = httpsUrl(evidenceUrl);
                  const label = `${impactMetrics[metric]} ${value.toLocaleString("en-US")}${value === 0 ? " (none observed)" : ""}`;
                  return <li key={metric}>{url ? <a href={url} className="community-link">{label} ↗</a> : label}
                    {observedAt && <small> Recorded <time dateTime={observedAt}>{formatDay(observedAt)}</time></small>}
                  </li>;
                })}</ul>
              )}
            </div>
            {mine && <ImpactForm contributionId={item.id} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Long write-ups show their first lines and fold the rest, so one record cannot fill the page. */
export function summaryParts(summary: string, visibleLines = 2): [string, string | null] {
  const lines = summary.trim().split(/\n+/);
  if (lines.length <= visibleLines + 1) return [summary.trim(), null];
  return [lines.slice(0, visibleLines).join("\n"), lines.slice(visibleLines).join("\n")];
}

export function ContributionPager({ route, page, hasMore, catalogId, repository }: { route: string; page: number; hasMore: boolean; catalogId?: string; repository?: string }) {
  if (page === 1 && !hasMore) return null;
  function href(to: number) {
    const params = new URLSearchParams({ page: String(to) });
    if (catalogId) params.set("catalogId", catalogId);
    if (repository) params.set("repository", repository);
    return `${route}?${params}`;
  }
  return (
    <nav className="community-actions community-pager" aria-label="Contribution pages">
      {page > 1 && <Link className="community-secondary" href={href(page - 1)}>Previous page</Link>}
      <span>Page {page}</span>
      {hasMore && page < 9999 && <Link className="community-secondary" href={href(page + 1)}>Next page</Link>}
    </nav>
  );
}
