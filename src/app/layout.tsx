import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";

// Inter is used for everything. Barlow Condensed is only for the homepage headline and the big plan prices.
// Both are downloaded when the app is built, then served from here.
const text = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });
const poster = Barlow_Condensed({ subsets: ["latin"], weight: "700", variable: "--font-barlow-condensed" });

export const metadata: Metadata = {
  title: { default: "Tapd", template: "%s | Tapd" },
  description: "Turn game film into a coach reel, a social reel and a list of colleges that fit.",
};
export const viewport: Viewport = { themeColor: "#09090b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${text.variable} ${poster.variable}`}><body className="min-h-dvh antialiased">
    <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript>{children}</body></html>;
}
