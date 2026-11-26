import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./board.css";

export const metadata: Metadata = {
  title: "Familienduell",
  description: "Das Familienduell für Feste und Feiern: Regie auf dem Smartphone, Board am Beamer.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1b2bd8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <head>
        <link rel="preload" href="/fonts/vt323.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/anton.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
