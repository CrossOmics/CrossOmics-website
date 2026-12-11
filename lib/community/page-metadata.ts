import type { Metadata } from "next";
import { communityCatalogItem, communitySession, registryV2Item } from "./service";

/** Title, description and link preview for a tool page, named after the tool. Shares the page's cached record. */
export async function toolMetadata(id: string, section?: { title: string; path: string }): Promise<Metadata> {
  const session = await communitySession();
  const result = session === null ? null : session?.registryV2Enabled === true ? await registryV2Item(id) : await communityCatalogItem(id);
  const item = result?.item;
  if (!item) return { title: section?.title ?? "Tool" };
  const title = section ? `${item.name} ${section.title.toLowerCase()}` : item.name;
  const description = item.description?.trim() || undefined;
  const url = `/community/catalog/${encodeURIComponent(item.id)}${section?.path ?? ""}`;
  return { title, description, alternates: { canonical: url },
    openGraph: { type: "website", siteName: "CrossOmics", title: `${title} · CrossOmics`, description, url } };
}
