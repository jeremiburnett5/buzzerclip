import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Outfit } from "next/font/google";
import { KeepUtm } from "@/components/keep-utm";
import "./globals.css";

const text = Outfit({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-outfit" });
const poster = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

const at = [process.env.NEXT_PUBLIC_APP_URL?.trim(), `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`].find((u) => u && !u.endsWith("undefined") && URL.canParse(u));

export const metadata: Metadata = {
  // Link previews need the whole address of the picture.
  metadataBase: new URL(at ?? "http://localhost:3100"),
  title: { default: "Tapd", template: "%s | Tapd" },
  openGraph: { siteName: "Tapd", type: "website" },
  twitter: { card: "summary_large_image" },
  description: "Every athlete deserves to be seen. Send Tapd a full game and get a highlight reel and a recruiting page for college coaches.",
};
export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${text.variable} ${poster.variable}`}><body className="min-h-dvh antialiased">
    <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript><KeepUtm />{children}</body></html>;
}
