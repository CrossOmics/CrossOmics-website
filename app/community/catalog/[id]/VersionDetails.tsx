import { repositoryVersionDate, type RepositoryVersion } from "@/lib/community/repositories";
import { toolTypeLabel } from "@/lib/community/tool-types";
import { lineageIssueLabels, type LineageNode } from "@/lib/community/lineage";
import { httpsUrl } from "@/lib/community/https-url";
import type { RegistryCredit } from "@/lib/community/registry-v2";
import RegistryCredits from "../../RegistryCredits";
import WithdrawVersion from "./WithdrawVersion";
import CorrectVersionCredits from "./CorrectVersionCredits";

const displayDate = (value: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value));

/** "Alexander Dobin and 8 others": the first name, then a count, so long author lists stay on one line. */
function creditSummary(credits: RegistryCredit[]) {
  const first = credits[0]?.name;
  if (!first) return null;
  const rest = credits.length - 1;
  return rest ? <><strong>{first}</strong> and {rest} {rest === 1 ? "other" : "others"}</> : <strong>{first}</strong>;
}

function repositoryName(url: string) {
  const parsed = httpsUrl(url);
  if (!parsed) return url;
  const { hostname, pathname } = new URL(parsed);
  return pathname.replace(/^\/|\/$/g, "") || hostname;
}

export default function VersionDetails({ version, parent, upstreamParent, issue, pipelineId, canManage, v2, recommended, detailsHref }: {
  version: RepositoryVersion; parent: RepositoryVersion | null; upstreamParent: RepositoryVersion | null; issue: LineageNode["issue"];
  pipelineId: string; canManage: boolean; v2: boolean; recommended: boolean; detailsHref?: string;
}) {
  const repo = httpsUrl(version.repo);
  const date = repositoryVersionDate(version);
  const evidence = "evidence_url" in version ? httpsUrl(version.evidence_url) : null;
  const type = toolTypeLabel("type" in version ? version.type : version.kind);
  const isUpdate = type === "Update";
  const registered = version.source !== "repository";
  const authors = "authors" in version ? version.authors : [];
  const updateAuthors = "updateAuthors" in version ? version.updateAuthors ?? [] : [];
  const authorLabel = updateAuthors.length ? "Upstream authors" : parent || isUpdate || version.parent ? "Recorded authors" : "Original authors";
  const citation = "citation" in version ? version.citation : null;
  const upstreamCitation = "upstreamCitation" in version ? version.upstreamCitation : null;
  const canCorrect = registered && canManage && "legacyKind" in version;
  const canWithdraw = registered && v2 && canManage && !version.withdrawn;
  const meta = [
    date && `${date.kind === "publication" ? "Published " : "Updated "}${displayDate(date.value)}`,
    parent && `Based on ${parent.label}`,
    !parent && upstreamParent && `Derived from ${upstreamParent.label} in ${repositoryName(upstreamParent.repo)}`
  ].filter(Boolean).join(" · ") || "Date not recorded";
  const byline = updateAuthors.length
    ? <>Update by {creditSummary(updateAuthors)}{authors.length > 0 && <> · Upstream by {creditSummary(authors)}</>}</>
    : authors.length ? <>By {creditSummary(authors)}</> : null;
  return (
    <li className="community-record community-version" data-version-id={version.id}>
      <header className="community-version-head">
        <h4>{version.source === "repository" ? "Observed repository update" : version.label}</h4>
        <span className="community-tag">{type}</span>
        {!version.withdrawn && recommended && <span className="community-tag community-recommended">Recommended</span>}
        {version.withdrawn && <span className="community-tag">Withdrawn</span>}
        <span className="community-version-meta">{meta}</span>
        <nav className="community-version-links" aria-label={`${version.label} links`}>
          {repo && <a href={repo} className="community-link">Repository</a>}
          {evidence && <a href={evidence} className="community-link">Verification</a>}
          {detailsHref && <a href={detailsHref} className="community-link community-version-details-link">View details</a>}
          {(canCorrect || canWithdraw) && <details className="community-version-manage">
            <summary aria-label={`Manage ${version.label}`} title="Manage version">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" /><circle cx="13" cy="8" r="1.5" /></svg>
            </summary>
            <div className="community-version-menu">
              {canCorrect && <CorrectVersionCredits pipelineId={pipelineId} versionId={version.id} existingAuthors={version.authors} existingMaintainers={version.maintainers} />}
              {canWithdraw && <WithdrawVersion pipelineId={pipelineId} versionId={version.id} />}
            </div>
          </details>}
        </nav>
      </header>
      {issue && <p className="community-version-issue">{lineageIssueLabels[issue]}</p>}
      {version.improvement && <p className="community-version-summary">{version.improvement}</p>}
      {byline && <p className="community-version-byline">{byline}</p>}
      {(authors.length > 0 || updateAuthors.length > 0 || citation || upstreamCitation) && <div className="community-version-more">
        {(authors.length > 0 || updateAuthors.length > 0) && <details>
          <summary>All credits</summary>
          <dl className="community-detail-grid">
            {authors.length > 0 && <div><dt>{authorLabel}</dt><dd><RegistryCredits credits={authors} /></dd></div>}
            {updateAuthors.length > 0 && <div><dt>Update authors</dt><dd><RegistryCredits credits={updateAuthors} /></dd></div>}
          </dl>
        </details>}
        {citation && <details>
          <summary>{isUpdate && !updateAuthors.length ? "Recorded citation" : "Cite this version"}</summary>
          <p className="community-citation">{citation}</p>
        </details>}
        {upstreamCitation && <details>
          <summary>Upstream citation</summary>
          <p className="community-citation">{upstreamCitation}</p>
        </details>}
      </div>}
    </li>
  );
}
