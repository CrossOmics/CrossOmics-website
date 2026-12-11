import type { Metadata } from "next";
import { communityBounty, communityCatalogItem, communitySession, publicContributor, registryV2Item } from "./service";

// Browsers receive page metadata after the not-found page renders, so a page that may 404 must name that case itself.
export const notFound: Metadata = { title: "Page not found" };

/** Title, description and link preview for a tool page, named after the tool. Shares the page's cached record. */
export async function toolMetadata(id: string, section?: { title: string; path: string }): Promise<Metadata> {
  const session = await communitySession();
  const result = session === null ? null : session?.registryV2Enabled === true ? await registryV2Item(id) : await communityCatalogItem(id);
  if (result && !result.item) return notFound;
  const item = result?.item;
  if (!item) return { title: section?.title ?? "Tool" };
  const title = section ? `${item.name} ${section.title.toLowerCase()}` : item.name;
  const description = item.description?.trim() || undefined;
  const url = `/community/catalog/${encodeURIComponent(item.id)}${section?.path ?? ""}`;
  return { title, description, alternates: { canonical: url },
    openGraph: { type: "website", siteName: "CrossOmics", title: `${title} · CrossOmics`, description, url } };
}

export async function contributorMetadata(slug: string): Promise<Metadata> {
  const { data, status } = await publicContributor(slug, {});
  if (status === 404) return notFound;
  if (!data) return { title: "Contributor" };
  const url = `/community/contributors/${slug}`;
  return { title: data.contributor.name, alternates: { canonical: url }, openGraph: { type: "profile", siteName: "CrossOmics", url } };
}

export async function requestMetadata(id: string): Promise<Metadata> {
  const { data, missing } = await communityBounty(id, undefined);
  if (missing) return notFound;
  return { title: data?.item.title || "Development request" };
}
