import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Homologa Prevención",
    short_name: "Homologa",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f7fb",
    theme_color: "#0f2544",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
