import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/community/account", "/community/admin", "/community/mine", "/community/registry/", "/community/desktop-sign-in", "/community/sign-in"] },
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
