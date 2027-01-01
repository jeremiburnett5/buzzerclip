import { Pricing } from "@/components/pricing";
import { SiteShell } from "@/components/site-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pricing", description: "Tapd plans for athletes and coaches. Prices are not final." };

export default function Page() {
  return (
    <SiteShell>
      <section className="bg-ink"><div className="wrap pt-10 pb-4 md:pt-16">
        <h1 className="poster text-[clamp(2.8rem,6vw,5.2rem)] leading-[0.92] uppercase">Start with one game. Stay for the season.</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-dim">Prices below are the current plans. They are not final. First game free to upload.</p>
      </div></section>
      <Pricing />
    </SiteShell>
  );
}
