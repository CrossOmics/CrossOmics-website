import { implementationLineage, repositoryAnchorId, repositoryGroups, repositoryVersionDate, type RepositoryItem, type RepositoryVersion } from "@/lib/community/repositories";
import { httpsUrl } from "@/lib/community/https-url";
import { lineageIssueLabels } from "@/lib/community/lineage";
import { toolTypeLabel } from "@/lib/community/tool-types";
import { buildLineage } from "@/lib/community/lineage";
import VersionLineage from "./VersionLineage";
import LineageDetails from "./LineageDetails";
import LineageHistory from "./LineageHistory";
import { ToolLineagePanel } from "./ToolLineageDisclosure";

/** The lineage explains relationships only; each version's full card lives in Repository versions. */
export default function ToolLineage({ item }: { item: RepositoryItem; v2?: boolean; canManage?: boolean }) {
  const versions = repositoryGroups(item).flatMap(repo => repo.versions);
  const implementations = implementationLineage(item);
  const byId = new Map(versions.map(version => [version.id, version]));
  const graph = buildLineage(versions);
  const parents = new Map(graph.edges.map(edge => [edge.child, edge.parent]));
  const issues = new Map(graph.nodes.map(node => [node.id, node.issue]));
  const recommended = "recommendedVersionIds" in item ? item.recommendedVersionIds ?? [] : [];
  const authors = (version: RepositoryVersion) => ("authors" in version ? version.updateAuthors ?? version.authors : []).map(credit => credit.name).join("; ");
  const repoHref = (url: string) => repositoryAnchorId(url) ? `#${encodeURIComponent(repositoryAnchorId(url)!)}` : undefined;
  const repoLink = (url: string) => {
    const safe = httpsUrl(url);
    const name = safe ? new URL(safe).pathname.replace(/^\/|\/$/g, "") || url : url;
    return safe ? <a className="community-link" href={safe}>{name}</a> : name;
  };
  const versionName = (version: RepositoryVersion) => version.source === "repository" ? "Observed repository update" : version.label;
  const dateOf = (version: RepositoryVersion) => repositoryVersionDate(version)?.value ?? null;
  const list = (names: string[]) => names.length ? names.join(", ") : "None yet";
  const nodeById = new Map(implementations.map(node => [node.version.id, node]));
  const implementationDetails = implementations.map(node => {
    const parent = node.parent ? nodeById.get(node.parent) : undefined;
    const derived = implementations.filter(other => other.parent === node.version.id).map(other => other.name);
    const ordered = [...node.repository.versions].sort((a, b) => (Date.parse(dateOf(b) ?? "") || 0) - (Date.parse(dateOf(a) ?? "") || 0));
    const shown = ordered.slice(0, 4);
    return <LineageDetails key={node.version.id} versionId={node.version.id} title={node.name}
      kind={node.repository.primary ? "Original implementation" : "Community implementation"} version={versionName(node.version)}
      withdrawn={node.version.withdrawn} href={repoHref(node.version.repo)}
      facts={[
        node.issue ? { label: "Origin", value: lineageIssueLabels[node.issue] }
          : parent ? { label: "Based on", value: `${parent.name} ${versionName(parent.version)}` }
          : { label: "Origin", value: "Start of this lineage" },
        { label: "Derived implementations", value: list(derived) },
        { label: "Repository", value: repoLink(node.repository.url) }
      ]}
      history={shown.map(version => ({ id: version.id, label: versionName(version), date: dateOf(version), current: version.id === node.version.id }))}
      moreHistory={ordered.length - shown.length} />;
  });
  const versionDetails = versions.map(version => {
    const parent = byId.get(parents.get(version.id) ?? "");
    const issue = issues.get(version.id);
    const children = versions.filter(other => parents.get(other.id) === version.id).map(versionName);
    const date = dateOf(version);
    return <LineageDetails key={version.id} versionId={version.id} title={versionName(version)}
      kind={toolTypeLabel("type" in version ? version.type : version.kind)} withdrawn={version.withdrawn} href={repoHref(version.repo)}
      facts={[
        issue ? { label: "Origin", value: lineageIssueLabels[issue] }
          : parent ? { label: "Based on", value: parent.repo === version.repo ? versionName(parent) : <>{versionName(parent)} in {repoLink(parent.repo)}</> }
          : { label: "Origin", value: "Start of this lineage" },
        { label: "Derived versions", value: list(children) },
        { label: "Repository", value: repoLink(version.repo) },
        { label: "Recorded", value: date ? <time dateTime={date}>{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(date))}</time> : "Date not recorded" }
      ]} />;
  });
  return <ToolLineagePanel>
    <h2 className="community-tool-lineage-title">Tool lineage</h2>
    <VersionLineage embedded toolLevel implementationLevel versions={implementations.map(node => ({ id: node.version.id, label: node.name,
      subtitle: node.version.source === "repository" ? "Observed repository update" : node.version.label,
      parent: node.parent, issue: node.issue, type: node.repository.primary ? "Original implementation" : "Community implementation",
      repo: node.repository.url, withdrawn: node.version.withdrawn, authors: authors(node.version) }))}
      recommendedIds={recommended} latestId={implementations[0]?.version.id} details={implementationDetails} />
    <LineageHistory>
      <p>All published versions and observed repository updates, with their exact recorded parent relationships.</p>
      <VersionLineage embedded versions={versions.map(version => ({id:version.id, label:version.source === "repository" ? "Observed repository update" : version.label,
        parent:version.parent, type:toolTypeLabel("type" in version ? version.type : version.kind), repo:version.repo,
        withdrawn:version.withdrawn, authors:authors(version)}))} recommendedIds={recommended} details={versionDetails} />
    </LineageHistory>
  </ToolLineagePanel>;
}
