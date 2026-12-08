import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "cyrillic-ext"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Qarz AI — Ikki tomonlama ishonchli qarz daftari",
  description:
    "Do'konchilar va mijozlar uchun Telegram bot hamda mobil ilovada ikki tomonlama tasdiqlanadigan zamonaviy qarz daftari.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Qarz AI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F7F5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz">
      <body className={`${plusJakarta.className} min-h-screen antialiased`}>
        {children}
      </body>
    </html>
  );
}
