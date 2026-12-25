import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Headlines and jersey numbers, reading text, and times and stats. Downloaded when the app is built, then served from here.
const display = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-barlow-condensed" });
const text = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: { default: "Tapd", template: "%s | Tapd" },
  description: "Turn game film into a coach reel, a social reel and a list of colleges that fit.",
};
export const viewport: Viewport = { themeColor: "#09090b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`}><body className="min-h-dvh antialiased">
    <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript>{children}</body></html>;
}
