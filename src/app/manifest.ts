import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FormAtlas",
    short_name: "FormAtlas",
    description:
      "Science-backed workout plans, budget-optimised INR meal plans, interactive 3D anatomy, and a read-only AI Fitness Coach.",
    start_url: "/",
    display: "standalone",
    background_color: "#030306",
    theme_color: "#030306",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
