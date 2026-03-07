import type { Metadata, Viewport } from "next";
import { Crimson_Pro, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import "./globals.css";

const crimsonPro = Crimson_Pro({
  variable: "--font-headline",
  subsets: ["latin"],
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-credit",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TruthStake",
  description:
    "Stake your credibility. Evaluate news articles blindly and earn credits.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#1a1a2e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${crimsonPro.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable} font-sans antialiased`}
      >
        <div className="pb-16">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}
