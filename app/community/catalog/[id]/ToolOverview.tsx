import type { RegistryCredit } from "@/lib/community/registry-v2";
import type { ReactNode } from "react";
import CompactCredits from "./CompactCredits";

export default function ToolOverview({ name, description, domain, status, citations, originalAuthors, maintainers, modalities, actions }: {
  name: string; description: string; domain: string; status: string; citations: number | null; originalAuthors: RegistryCredit[];
  maintainers: RegistryCredit[]; modalities: string[]; actions?: ReactNode;
}) {
  const formats = modalities.filter(value => value.trim());
  return <header className="community-heading community-tool-heading" aria-label="Tool overview">
    <div className="community-tool-header-layout">
      <div className="community-tool-introduction">
        <h1>{name}</h1>
        <p>{description}</p>
        {originalAuthors.length > 0 && <dl className="community-tool-authors"><div><dt>Original authors</dt>
          <dd><CompactCredits credits={originalAuthors} label="authors" /></dd></div></dl>}
        {actions && <div className="community-actions">{actions}</div>}
      </div>
      <aside className="community-tool-dossier" aria-label="Tool facts">
        <dl className="community-tool-facts">
          <div><dt>Domain</dt><dd className="community-tool-domain">{domain}</dd></div>
          <div><dt>Status</dt><dd><span className={`community-tool-status${status === "active" ? " is-active" : ""}`}>{status}</span></dd></div>
          <div><dt>Recent citations</dt><dd>{citations == null ? <span className="community-overview-empty">Not available</span> : citations.toLocaleString("en-US")}</dd></div>
          {formats.length > 0 && <div><dt>Modalities</dt><dd>{formats.join(", ")}</dd></div>}
        </dl>
        <dl className="community-tool-maintainers"><div><dt>Community maintainers</dt><dd>{maintainers.length ? <CompactCredits credits={maintainers} label="maintainers" /> : <span className="community-overview-empty">No maintainers assigned</span>}</dd></div></dl>
      </aside>
    </div>
  </header>;
}
