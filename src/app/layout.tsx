import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Outfit } from "next/font/google";
import { KeepUtm } from "@/components/keep-utm";
import "./globals.css";

const text = Outfit({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-outfit" });
const poster = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow-condensed" });

export const metadata: Metadata = {
  title: { default: "Tapd", template: "%s | Tapd" },
  description: "Every athlete deserves to be seen. Send Tapd a full game and get a highlight reel and a recruiting page for college coaches.",
};
export const viewport: Viewport = { themeColor: "#100e0c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${text.variable} ${poster.variable}`}><body className="min-h-dvh antialiased">
    <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript><KeepUtm />{children}</body></html>;
}
