import { Pricing } from "@/components/pricing";
import { SiteShell } from "@/components/site-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pricing", description: "Tapd plans for athletes and coaches. Prices are not final." };

export default function Page() {
  return (
    <SiteShell>
      <Pricing page />
    </SiteShell>
  );
}
