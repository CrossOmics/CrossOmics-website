import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { communityCatalogItem, communitySession, registryV2Item, toolManagement, toolGovernance } from "@/lib/community/service";
import { toolMaintainers } from "@/lib/community/tool-maintenance";
import type { RegistryItemV2 } from "@/lib/community/registry-v2";
import EditProjectMetadata from "./EditProjectMetadata";
import RegistryMetadata from "../../RegistryMetadata";
import RepositoryVersions from "./RepositoryVersions";
import ToolLineage from "./ToolLineage";
import { ToolLineageProvider, ToolLineageToggle } from "./ToolLineageDisclosure";
import ToolOverview from "./ToolOverview";
import { httpsUrl } from "@/lib/community/https-url";
import { toolMetadata } from "@/lib/community/page-metadata";

export function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return params.then(({ id }) => toolMetadata(id));
}

export default async function RegistryDetail({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, session] = await Promise.all([params, communitySession()]);
  const v2 = session?.registryV2Enabled === true;
  const result = session === null ? null : v2 ? await registryV2Item(id) : await communityCatalogItem(id);
  if (!result) return <p className="community-notice">The registry is temporarily unavailable. Try refreshing this page.</p>;
  const { item } = result;
  if (!item) notFound();
  const citations = item.metrics?.recent_citations;
  const managed = v2 && session?.contributor ? await toolManagement(item.id) : null;
  const v2Item = v2 ? item as RegistryItemV2 : null;
  const governance = v2 ? await toolGovernance(item.id) : null;
  const maintainers = v2Item ? toolMaintainers(v2Item) : [];
  const originalAuthors = v2Item?.versions.find(version => version.type === "original")?.authors ?? [];
  return (
    <ToolLineageProvider>
      <ToolOverview name={item.name} description={item.description} domain={item.domain} status={item.status} citations={citations ?? null}
        originalAuthors={originalAuthors} maintainers={maintainers} modalities={item.modalities ?? []}
        actions={<>
          {v2 && <Link className="community-primary" href={`/community/registry/submit?pipelineId=${item.id}`}>Submit an update</Link>}
          <ToolLineageToggle />
          <Link className="community-secondary" href={`/community/catalog/${item.id}/governance`}>Public governance</Link>
          {managed?.data && <Link className="community-secondary" href={`/community/catalog/${item.id}/manage`}>Manage this tool</Link>}
        </>} />
      {[item.algorithms, item.inputs, item.outputs].some(values => values?.some(value => value.trim())) &&
        <section className="community-section">
          <h2>Algorithms and data</h2>
          <RegistryMetadata metadata={{ algorithms: item.algorithms, inputs: item.inputs, outputs: item.outputs }} />
        </section>}
      {v2 && session?.canManageRegistry && !managed?.data && <EditProjectMetadata pipelineId={item.id} metadata={item} />}
      <ToolLineage item={item} v2={v2} canManage={session?.canManageRegistry === true} />
      <RepositoryVersions item={item} v2={v2} canManage={session?.canManageRegistry === true} governanceState={governance?.data?.state} />
      {item.papers.length > 0 && (
        <section className="community-section">
          <h2>Related papers</h2>
          <ul className="community-record-list">
            {item.papers.map((paper) => {
              const url = httpsUrl(paper.url) || (paper.doi && httpsUrl(`https://doi.org/${paper.doi}`));
              const label = paper.title || paper.doi || "Paper";
              return <li key={paper.doi || paper.url || label}>{url ? <a href={url} className="community-link">{label} ↗</a> : label}</li>;
            })}
          </ul>
        </section>
      )}
    </ToolLineageProvider>
  );
}
