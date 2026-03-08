import type { Metadata, Viewport } from "next";
import { Crimson_Pro, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { TopNav } from "@/components/top-nav";
import { Providers } from "@/components/providers";
import { AdminFab } from "@/components/admin-fab";
import { ActivityToasts } from "@/components/activity-toasts";
import { LiveRoundBanner } from "@/components/live-round-banner";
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
        <Providers>
          <TopNav />
          <div className="pt-24 sm:pt-14">
            <LiveRoundBanner />
            {children}
          </div>
          <AdminFab />
          <ActivityToasts />
          <Toaster position="bottom-right" visibleToasts={3} duration={5000} />
        </Providers>
      </body>
    </html>
  );
}
