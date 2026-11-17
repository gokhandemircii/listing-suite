import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Makes relative metadata URLs (the property page's share image, canonical
  // links) absolute, which is what the crawlers that read them require.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001"),
  title: {
    default: "Listing Suite",
    template: "%s · Listing Suite",
  },
  description: "Bir ilan girin, yayına hazır her şey çıksın.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      // Turkish, and it is load-bearing: screen readers pronounce the page
      // with it, and the browser picks its spellchecker and hyphenation from
      // it. Leaving "en" on Turkish copy reads the text out in English.
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
