import { Audience } from "@/components/audience";
import { Breakdown } from "@/components/breakdown";
import { Compare } from "@/components/compare";
import { Hero } from "@/components/hero";
import { Faq } from "@/components/home-copy";
import { Mission } from "@/components/mission";
import { Pricing } from "@/components/pricing";
import { Recruiting, TeamFilm } from "@/components/showcase";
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
      <Audience />
      <Recruiting s={s} page={page} />
      <TeamFilm clips={clips} film={!!s.game} href={s.game ? `/games/${s.game.id}` : "/dashboard?role=coach"} />
      <SportPicker />
      <Compare />
      <Pricing />
      <Faq />
    </SiteShell>
  );
}
