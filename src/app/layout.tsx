import type { Metadata } from "next";
import { GoogleTagManager } from "@next/third-parties/google";
import { Suspense } from "react";
import { AppProviders } from "@/providers";
import { Footer, Header } from "@/components/layouts";
import { PageTracker } from "@/components/analytics/PageTracker";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: "Harsh Hasthkala",
    template: "%s | Harsh Hasthkala",
  },
  description: "Premium handcrafted personalized gifts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim();

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Suspense fallback={null}>
          <PageTracker />
        </Suspense>
        <AppProviders>
          <Header />
          <main id="main-content" className="flex flex-1 flex-col">
            {children}
          </main>
          <Footer />
        </AppProviders>
      </body>
      {gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}
    </html>
  );
}
