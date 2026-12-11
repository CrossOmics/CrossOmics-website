import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import "./globals.css";
import { siteUrl } from "@/lib/site";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

const description = "Discover community tools, submit improvements, find requests, and track contributions to computational biology.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "CrossOmics Community", template: "%s · CrossOmics" },
  description,
  // No shared og:title or description: link previews fall back to each page's own <title> and description.
  openGraph: { type: "website", siteName: "CrossOmics" },
  twitter: { card: "summary" }
};

// Matches `color-scheme: only light` in globals.css — keeps browser-level dark mode
// from auto-inverting a design that has no dark theme.
export const viewport: Viewport = {
  colorScheme: "only light"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
