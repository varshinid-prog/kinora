import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/newsreader";
import { PRODUCT_DESCRIPTION, PRODUCT_NAME } from "@/lib/brand";
import { PreferencesProvider } from "@/components/site/preferences-provider";
import { getPublicSiteOrigin } from "@/lib/site/origin";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: getPublicSiteOrigin(),
  title: { default: PRODUCT_NAME, template: `%s | ${PRODUCT_NAME}` },
  description: PRODUCT_DESCRIPTION,
  applicationName: PRODUCT_NAME,
  icons: { icon: "/favicon.svg", apple: "/apple-icon.png" },
  manifest: "/manifest.webmanifest",
  openGraph: { title: PRODUCT_NAME, description: PRODUCT_DESCRIPTION, type: "website", images: [{ url: "/branding/kinora-social.png", width: 1200, height: 630, alt: "Kinora rehabilitation platform" }] },
  twitter: { card: "summary_large_image", title: PRODUCT_NAME, description: PRODUCT_DESCRIPTION, images: ["/branding/kinora-social.png"] },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: "#f6f5f0", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en" suppressHydrationWarning><body><Script src="/theme-init.js" strategy="beforeInteractive"/><PreferencesProvider>{children}</PreferencesProvider></body></html>; }
