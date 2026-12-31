import { Audience } from "@/components/audience";
import { Breakdown } from "@/components/breakdown";
import { CoachSection } from "@/components/coaches";
import { Compare } from "@/components/compare";
import { Hero } from "@/components/hero";
import { Faq } from "@/components/home-copy";
import { Mission } from "@/components/mission";
import { Pricing } from "@/components/pricing";
import { Recruiting } from "@/components/showcase";
import { SiteShell } from "@/components/site-shell";
import { SportPicker } from "@/components/sport-picker";
import { sample, sampleAlbums } from "@/lib/sample";
import { AUTO } from "@/lib/scouting";

export const dynamic = "force-dynamic";

export default function Landing() {
  const s = sample(), page = s.player ? `/p/${s.player.slug}?preview=1` : "/signup?role=player", clips = sampleAlbums(s);
  const albums = AUTO.flatMap((a) => { const n = clips.filter((c) => a.label && c.labels.includes(a.label)).length; return n ? [{ name: a.name, n }] : []; });
  return (
    <SiteShell>
      <Hero page={page} reel={s.reel} albums={albums} name={s.player?.name ?? "Marcus Hill"} line={`${s.looks.height} ${s.looks.position} · ${s.looks.gpa} GPA`} />
      <Mission />
      <Breakdown page={page} />
      <Recruiting s={s} page={page} />
      <CoachSection room={s.game ? `/games/${s.game.id}` : "/dashboard?role=coach"} />
      <Audience />
      <SportPicker />
      <Compare />
      <Pricing />
      <Faq />
    </SiteShell>
  );
}
