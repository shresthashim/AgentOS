import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Splash } from "@/components/splash";
import { ThemeProvider } from "@/components/theme";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Headlines in Geist; reading text in DM Sans, the AgentOS app's own face; Geist
// Mono for small technical labels. Self-hosted variable fonts (SIL Open Font
// License, see ./fonts), so builds and first paint never depend on a font service.
const display = localFont({
  src: "./fonts/geist-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-display",
  display: "swap",
});
const body = localFont({
  src: "./fonts/dm-sans-latin-wght-normal.woff2",
  weight: "100 1000",
  variable: "--font-body",
  display: "swap",
});
const mono = localFont({
  src: "./fonts/geist-mono-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
};

export const viewport: Viewport = {
  // The site opens dark whatever the system setting is.
  themeColor: "#06070b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // next-themes sets the theme class on <html> before paint, so React sees a difference.
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <Splash />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
