import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nihility",
    short_name: "Nihility",
    description: "Is the reason you own it still true?",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#16161d",
    icons: [
      { src: "/assets/img/webclip.png", sizes: "256x256", type: "image/png" },
      { src: "/assets/img/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  }
}
