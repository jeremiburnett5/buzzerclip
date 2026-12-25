import type { Metadata, Viewport } from "next";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./globals.css";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: { default: "Tapd", template: "%s | Tapd" },
  description: "Turn game film into a coach reel, a social reel and a list of colleges that fit.",
};
export const viewport: Viewport = { themeColor: "#09090b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="min-h-dvh antialiased">
    {env("DEMO") && <p className="border-b border-line bg-panel px-4 py-2 text-center text-sm text-dim">View-only demo with made-up players and sample film. Nothing can be added or changed.</p>}
    {children}
  </body></html>;
}
