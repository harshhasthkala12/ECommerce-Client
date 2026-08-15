import type { Metadata } from "next";
import { AppProviders } from "@/providers";
import { Footer, Header } from "@/components/layouts";
import "./globals.css";

export const metadata: Metadata = {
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
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AppProviders>
          <Header />
          <main id="main-content" className="flex flex-1 flex-col">
            {children}
          </main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
