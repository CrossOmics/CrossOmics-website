import type { MetadataRoute } from "next";
import { registryV2Catalog } from "@/lib/community/service";
import { siteUrl } from "@/lib/site";

// Built per request so newly published tools appear without a redeploy.
export const dynamic = "force-dynamic";

const publicPages = ["/", "/community/overview", "/community/about", "/community/guide", "/community/guide/tool-maintainer",
  "/community/guide/platform-administrator", "/community/governance", "/community/ranking", "/community/requests",
  "/community/contributors", "/community/activity", "/community/submit"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data } = await registryV2Catalog();
  const tools = (data?.items ?? []).flatMap(item => {
    const path = `/community/catalog/${encodeURIComponent(item.id)}`;
    return [{ url: siteUrl + path }, { url: `${siteUrl}${path}/governance` }];
  });
  return [...publicPages.map(path => ({ url: siteUrl + path })), ...tools];
}
