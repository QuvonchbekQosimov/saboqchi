import type { MetadataRoute } from "next";
import { publicPages, siteUrl } from "@/shared/seo/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map(path => ({ url: new URL(path, siteUrl).href }));
}
