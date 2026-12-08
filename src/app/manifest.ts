import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Qarz AI — Aqlli qarz daftari va Telegram bot",
    short_name: "Qarz AI",
    description:
      "Do'konlar va mijozlar uchun ikki tomonlama tasdiqlanadigan aqlli qarz daftari",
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
