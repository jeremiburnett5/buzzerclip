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
import { albumTiles, sample, sampleAlbums } from "@/lib/sample";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Tapd | High School Sports Highlights, Recruiting and Scouting" } };

export default function Landing() {
  const s = sample(), page = "/sample?preview=1", room = "/sample/film";
  return (
    <SiteShell>
      <Hero page={page} room={room} reel={s.reel} albums={albumTiles(sampleAlbums(s))} name={s.player?.name ?? "Maya Hill"} line={`${s.looks.height} ${s.looks.position} · ${s.looks.gpa} GPA`} />
      <Audience />
      <Breakdown />
      <Recruiting page={page} />
      <CoachSection room={room} />
      <Mission />
      <SportPicker />
      <Compare />
      <Pricing />
      <Faq />
    </SiteShell>
  );
}
