import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import { KeepUtm } from "@/components/keep-utm";
import "./globals.css";

// Inter is used for everything. Barlow Condensed is only for the homepage headline and the big plan prices.
// Both are downloaded when the app is built, then served from here.
const text = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });
const poster = Barlow_Condensed({ subsets: ["latin"], weight: "700", variable: "--font-barlow-condensed" });

export const metadata: Metadata = {
  title: { default: "Tapd", template: "%s | Tapd" },
  description: "Every sport. Every athlete. Every level. Send Tapd a full game and get back a highlight reel and a recruiting page to send to college coaches.",
};
export const viewport: Viewport = { themeColor: "#09090b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${text.variable} ${poster.variable}`}><body className="min-h-dvh antialiased">
    <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript><KeepUtm />{children}</body></html>;
}
