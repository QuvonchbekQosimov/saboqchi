import type { MetadataRoute } from "next";
import { localSite, siteUrl } from "@/shared/seo/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: localSite ? "/" : ["/api/", "/hisob", "/kirish", "/royxatdan-otish", "/parolni-tiklash", "/ish-xonasi", "/laboratoriyalar/"] },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
