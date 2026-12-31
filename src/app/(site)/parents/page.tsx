import Link from "next/link";
import { Levels } from "@/components/levels";
import { Depth } from "@/components/motion";
import { Photo } from "@/components/photo";
import { SampleReel } from "@/components/sample-reel";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";
import { priceLine } from "@/lib/plans";
import { sample } from "@/lib/sample";
import { utmOf } from "@/lib/utm";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Your kid has the talent. | Tapd" }, description: "Send Tapd their full game. Get back a highlight reel with their best plays, their name, and music, plus a recruiting page to send to college coaches." };

const STEPS = [
  ["Send the full game", "Upload it from your phone, camera or Hudl. Add their jersey number and color."],
  ["Tapd finds their plays", "It automatically turns the full game into highlights. You check them and keep the best. If one got missed, you can add it."],
  ["Send it to coaches", "You get finished reels and a recruiting page with their film, grades and measurables on one link."],
] as const;

export default async function Parents({ searchParams }: PageProps<"/parents">) {
  const utm = utmOf(await searchParams), s = sample(), game = priceLine("first_game", "year").replace(" one time", ""), season = priceLine("athlete", "year");
  const cta = <StartLink role="player" utm={utm}>Get Their Highlight Reel</StartLink>;
  return (
    <SiteShell plain>
      <section className="overflow-hidden bg-ink"><div className="wrap grid items-center gap-10 pt-3 pb-14 md:pt-8 md:pb-20 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div>
          <h1 className="poster text-[clamp(2.9rem,5.4vw,5.5rem)] leading-[0.94] text-balance uppercase">Your kid has the talent. College coaches just haven&apos;t seen it.</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-dim md:mt-6">Send Tapd their full game. Get back a highlight reel with their best plays, their name, and music, plus a recruiting page to send to college coaches.</p>
          <div className="mt-6">{cta}</div>
          <p className="mt-3 font-medium">First game free to upload. {game} for the finished reels.</p>
          <p className="mt-1 text-sm text-dim">Live for basketball, girls and boys.</p>
        </div>
        <div className="relative isolate py-8"><Photo eager name="athletes/girls-basketball-team-huddle" alt="A basketball team in a huddle before a game" at="50% 40%" deep className="absolute! inset-0" />
          <Depth by={-10} className="relative mx-auto w-[68%] max-w-[19rem]"><SampleReel id={s.reel} /></Depth></div>
      </div></section>
      <section className="bg-band"><div className="wrap py-14 md:py-20"><h2 className="display">One full game in. A reel worth sending out.</h2>
        <ol className="mt-8 grid gap-4 lg:grid-cols-3">{STEPS.map(([t, x], i) => <li key={t} className="rounded-lg border border-white/10 bg-panel p-6 sm:p-8"><span className="num text-2xl text-dim">{i + 1}</span><h3 className="mt-3 text-xl font-semibold">{t}</h3><p className="mt-2 leading-relaxed text-dim">{x}</p></li>)}</ol>
        <p className="mt-5 max-w-3xl leading-relaxed text-dim">Automatic clipping works best when the score is visible in the video. Support for more kinds of film is coming.</p>
        {s.player && <p className="mt-3"><Link href={`/p/${s.player.slug}?preview=1`} className="font-semibold underline underline-offset-4">See a sample recruiting page</Link></p>}</div></section>
      <section className="bg-ink"><div className="wrap py-14 md:py-20"><h2 className="display">Every level of college. Not just D1.</h2><p className="mt-4 mb-8 max-w-2xl text-lg leading-relaxed text-dim">No one can promise a scholarship. We can give your kid everything they need to get seen and go after one.</p><Levels /></div></section>
      <section className="bg-band"><div className="wrap py-14 md:py-20"><div className="grid overflow-hidden rounded-xl bg-panel lg:grid-cols-[1fr_1.3fr]"><Photo name="athletes/family-bonding-with-football" alt="A family smiling together with a football" at="50% 35%" className="aspect-[3/2] rounded-none border-0 lg:aspect-auto" /><div className="p-6 sm:p-10">
        <h2 className="display">We believe in your kid. Let&apos;s make college coaches see it.</h2>
        <dl className="mt-7 grid gap-6 sm:grid-cols-2"><div><dt className="font-semibold">One game</dt><dd><span className="poster text-7xl leading-none">{game}</span> <span className="text-dim">one time</span></dd></div>
          <div><dt className="font-semibold">All season</dt><dd><span className="poster text-7xl leading-none">$9.92</span> <span className="text-dim">/mo, billed {season}</span></dd></div></dl>
        <p className="my-6 text-dim">Free to upload your first game, with no card. If the first reel isn&apos;t worth sending to a coach, request a full refund within 7 days. Automatic clipping has a monthly limit.</p>{cta}</div></div></div></section>
    </SiteShell>
  );
}
