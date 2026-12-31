import { SiteShell } from "@/components/site-shell";
import { SportPicker } from "@/components/sport-picker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Every sport", description: "Basketball is live on Tapd. Get early access for football, soccer, volleyball, softball, lacrosse, track and every other high school, club and AAU sport." };

export default function Page() { return <SiteShell><SportPicker top /></SiteShell>; }
