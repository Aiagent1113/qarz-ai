import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Qarz AI — Ovozli AI qarz daftari",
    short_name: "Qarz AI",
    description:
      "Kichik do'kon va savdo nuqtalari uchun ovozli AI qarz daftari",
    start_url: "/app",
    display: "standalone",
    background_color: "#F7F7F5",
    theme_color: "#111214",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
