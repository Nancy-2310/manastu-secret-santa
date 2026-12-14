import type { Metadata, Viewport } from "next";
import "./globals.css";

const base = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: {
    default: "Secret Santa Mission · Manastu Space",
    template: "%s · Manastu Space Secret Santa",
  },
  description:
    "An intergalactic Christmas mission from Manastu Space. Open your gift box among the stars and discover who you'll be Secret Santa for.",
  applicationName: "Manastu Space Secret Santa",
  openGraph: {
    type: "website",
    siteName: "Manastu Space Secret Santa",
    title: "Find out who you're Secret Santa for!",
    description: "Your Secret Santa mission from Manastu Space Mission Control awaits.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#03083C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only-focusable fixed left-3 top-3 z-50 rounded-full bg-plasma px-4 py-2 text-sm font-bold text-orbit">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
