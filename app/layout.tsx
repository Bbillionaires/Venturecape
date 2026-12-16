import type { Metadata, Viewport } from "next";
import fs from "node:fs";
import path from "node:path";
import { GeistSans } from "geist/font/sans";
import { GeistSerif } from "geist/font/serif";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { CountryProvider } from "@/components/country/CountryProvider";
import { PREPAINT_SCRIPT } from "@/lib/country-storage";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.slogan}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { siteName: SITE.name, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
  ...(SITE.noindex ? { robots: { index: false, follow: false, nocache: true } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#030711",
  colorScheme: "dark",
};

/** Intro video is used only when the licensed asset has actually been installed. */
function introVideoInstalled(): boolean {
  const dir = path.join(process.cwd(), "public/media");
  return ["venturecape-intro.mp4", "venturecape-intro.webm"].some((f) => fs.existsSync(path.join(dir, f)));
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${GeistSerif.variable} ${GeistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
        <noscript>
          <style>{`.vc-preload{display:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-full">
        <CountryProvider hasIntroVideo={introVideoInstalled()}>{children}</CountryProvider>
      </body>
    </html>
  );
}
