import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://formatlas.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/privacy", "/terms", "/disclaimer"],
      disallow: ["/admin", "/account", "/onboarding", "/companion"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
