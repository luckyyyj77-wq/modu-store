import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "모두스토어",
    short_name: "모두스토어",
    description: "App Store와 Play Store를 한 번에 검색하고 비교해요.",
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#f1efea",
    theme_color: "#f1efea",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
