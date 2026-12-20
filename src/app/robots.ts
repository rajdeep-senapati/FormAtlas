import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://getformatlas.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/privacy", "/terms", "/disclaimer"],
      disallow: [
        "/dashboard",
        "/training",
        "/nutrition",
        "/progress",
        "/anatomy",
        "/onboarding",
        "/admin",
        "/account",
        "/companion",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
