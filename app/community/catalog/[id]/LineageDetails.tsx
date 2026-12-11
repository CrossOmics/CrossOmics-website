import type { ReactNode } from "react";

export type LineageFact = { label: string; value: ReactNode };
export type LineageHistoryEntry = { id: string; label: string; date: string | null; current: boolean };

/**
 * What the lineage panel shows for a selected node: where it sits in the lineage, never the
 * version's description, credits or citations, which belong to the Repository versions card.
 */
export default function LineageDetails({ versionId, title, kind, version, withdrawn, facts, history, moreHistory = 0, href }: {
  versionId: string; title: string; kind: string; version?: string; withdrawn?: boolean;
  facts: LineageFact[]; history?: LineageHistoryEntry[]; moreHistory?: number; href?: string;
}) {
  return <li className="community-record community-lineage-details" data-version-id={versionId}>
    <header className="community-lineage-details-head">
      <h4>{title}</h4>
      <span className="community-tag">{kind}</span>
      {version && <span className="community-lineage-details-version">{version}</span>}
      {withdrawn && <span className="community-tag">Withdrawn</span>}
      {href && <a href={href} className="community-link community-lineage-details-link">View in Repository versions</a>}
    </header>
    <dl className="community-lineage-facts">
      {facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
    </dl>
    {history && history.length > 0 && <div className="community-lineage-versions">
      <p>Versions in this repository</p>
      <ol>{history.map(entry => <li key={entry.id} aria-current={entry.current ? "true" : undefined}>
        <span>{entry.label}</span>{entry.date && <time dateTime={entry.date}>{lineageDate(entry.date)}</time>}{entry.current && <em>Shown in lineage</em>}
      </li>)}</ol>
      {moreHistory > 0 && <p className="community-lineage-more">{moreHistory} earlier {moreHistory === 1 ? "version is" : "versions are"} in the complete version history.</p>}
    </div>}
  </li>;
}

export function lineageDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}
