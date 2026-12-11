"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { GovernanceState } from "@/lib/community/governance";
import { browseRepositories, repositoryAnchorId, repositoryGroups, repositoryVersionDate, repositorySummary, sameRepository, type RepositoryItem } from "@/lib/community/repositories";
import VersionDetails from "./VersionDetails";

const displayDate = (value: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value));

export default function RepositoryVersions({ item, governanceState, v2 = false, canManage = false }: {
  item: RepositoryItem; v2?: boolean; canManage?: boolean; governanceState?: GovernanceState;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"updated" | "popularity">("updated");
  const [targetId, setTargetId] = useState<string | null>(null);
  const all = useMemo(() => repositoryGroups(item).map(repo => ({ ...repo, pinned: governanceState
    ? governanceState.recommendations.some(target => sameRepository(target.repository, repo.url)) || !!governanceState.adminPick && sameRepository(governanceState.adminPick.repository, repo.url)
    : repo.pinned })), [item, governanceState]);
  const groups = browseRepositories(all, query, sort);
  const hasPopularity = all.some(repo => typeof repo.stars === "number");
  useEffect(() => {
    const reveal = (hash: string) => {
      let id: string;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      if (!all.some(repo => repositoryAnchorId(repo.url) === id)) return;
      setQuery("");
      setTargetId(id);
    };
    const onHash = () => reveal(window.location.hash);
    const onLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof window.Element ? event.target.closest("a[href]") : null;
      if (!link) return;
      const url = new URL(link.getAttribute("href")!, window.location.href);
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.origin === window.location.origin) reveal(url.hash);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onLink);
    return () => { window.removeEventListener("hashchange", onHash); document.removeEventListener("click", onLink); };
  }, [all]);
  useEffect(() => {
    if (!targetId || query) return;
    const target = document.getElementById(targetId);
    if (!target) return;
    target.scrollIntoView?.({ block: "start" });
    target.focus({ preventScroll: true });
    setTargetId(null);
  }, [targetId, query, all]);
  return <section className="community-section" id="versions" aria-labelledby="versions-title">
    <div className="community-section-heading"><div><h2 id="versions-title">Repository versions</h2>
      <p>Different implementations of {item.name}. Maintainer picks appear first, followed by the latest updates.</p></div>
      <span className="community-tag">{all.length} {all.length === 1 ? "repository" : "repositories"}</span></div>
    <div className="community-repository-filters">
      <label>Search repositories<input type="search" value={query} maxLength={120} placeholder="Search by name, repository, or highlight" onChange={event => setQuery(event.target.value)} /></label>
      <label>Sort by<select value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
        <option value="updated">Last updated · newest first</option>
        {hasPopularity && <option value="popularity">Popularity · GitHub stars</option>}
      </select></label>
    </div>
    <p className="community-results-meta" role="status">{groups.length} of {all.length} repositories</p>
    {!groups.length ? <p className="community-notice">{all.length ? "No repositories match this search. Try a different name." : "No repositories have been registered yet."}</p> :
      <ul className="community-repositories">{groups.map(repo => {
        const latest = repo.latestPublished ?? repo.latest;
        const date = repo.latest ? repositoryVersionDate(repo.latest) : null;
        const summary = repositorySummary(item, repo);
        const { evidence, benchmark } = summary;
        const picks = governanceState?.recommendations.filter(target => sameRepository(target.repository, repo.url)) ?? [];
        const adminOnly = governanceState ? !!governanceState.adminPick && sameRepository(governanceState.adminPick.repository, repo.url) && !picks.length : repo.adminSelected;
        const lineage = latest ? repo.lineage.find(entry => entry.version.id === latest.id) : undefined;
        const meta = [
          repo.primary ? "Original repository" : "Community implementation",
          typeof repo.stars === "number" ? `${repo.stars.toLocaleString("en-US")} stars` : null
        ].filter(Boolean).join(" · ");
        return <li key={repo.url} id={repositoryAnchorId(repo.url) ?? undefined} tabIndex={-1} className={`community-repository community-repository-compact${repo.pinned ? " is-pinned" : ""}`} data-repository={repo.url}>
          <header className="community-repository-head">
            <h3>{repo.name}</h3>
            {repo.pinned && <span className="community-tag community-pinned-tag">{adminOnly ? "Platform endorsement" : "Maintainer Pick"}</span>}
            <span className="community-repository-meta">{meta} · {date?.kind === "publication" ? "Latest publication" : "Latest update"} {date ? <time dateTime={date.value}>{displayDate(date.value)}</time> : "date unavailable"}</span>
            <nav className="community-repository-links" aria-label={`${repo.name} links`}>
              <a className="community-link" href={repo.url}>View repository</a>
              <Link className="community-link" href={`/community/activity?${new URLSearchParams({ catalogId: item.id, repository: repo.url })}`}>View contributions</Link>
              <Link className="community-link" href={`/community/catalog/${item.id}/governance?${new URLSearchParams({ repository: repo.url })}`}>Governance</Link>
            </nav>
          </header>
          <p className="community-repository-description">{summary.purpose}</p>
          {picks.filter(target => target.versionId).map(target => <p className="community-repository-pick" key={target.versionId}>Pick applies to {target.label || "a specific published version"}.</p>)}
          <div className="community-repository-more">
            {latest && <details className="community-update-details community-repository-details"><summary>{latest.source === "repository" ? "Repository details" : latest.withdrawn ? "Withdrawn version and credits" : "Update details and credits"}</summary>
              <ul className="community-record-list">
                <VersionDetails version={latest} parent={lineage?.parent ?? null} upstreamParent={lineage?.upstreamParent ?? null}
                  issue={lineage?.issue ?? null} pipelineId={item.id}
                  canManage={canManage && latest.source !== "repository"} v2={v2}
                  recommended={"recommendedVersionIds" in item && !!item.recommendedVersionIds?.includes(latest.id)} />
              </ul>
            </details>}
            <details className="community-repository-details"><summary>Compatibility and evidence</summary>
              <dl className="community-value-summary">
                <div><dt>Compatibility</dt><dd>{summary.compatibility}</dd></div>
                <div><dt>Performance</dt><dd>{summary.performance}</dd></div>
                <div><dt>Evidence</dt><dd className="community-value-evidence">{benchmark && <a className="community-link" href={benchmark}>Benchmark report ↗</a>}
                  {evidence && evidence !== benchmark && <a className="community-link" href={evidence}>{/\/pull\/\d+(?:$|[/?#])/.test(evidence) ? "Pull request evidence" : "Submitted evidence"} ↗</a>}
                  {!benchmark && !evidence && "No review or benchmark evidence provided."}</dd></div>
              </dl>
              {repo.benchmark && benchmark && (repo.benchmark.wallTime || repo.benchmark.peakRss) && <dl className="community-benchmark-metrics">
                {repo.benchmark.wallTime && <div><dt>Wall time</dt><dd>{repo.benchmark.wallTime}</dd></div>}
                {repo.benchmark.peakRss && <div><dt>Peak RSS</dt><dd>{repo.benchmark.peakRss}</dd></div>}
              </dl>}
            </details>
          </div>
        </li>;
      })}</ul>}
  </section>;
}
