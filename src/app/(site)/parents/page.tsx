import Link from "next/link";
import { Phone } from "@/components/devices";
import { Levels } from "@/components/levels";
import { SampleReel } from "@/components/sample-reel";
import { SiteShell } from "@/components/site-shell";
import { StartLink } from "@/components/start-link";
import { FREE, PLANS, REFUND } from "@/lib/plans";
import { MATCHING } from "@/components/showcase";
import { sample } from "@/lib/sample";
import { utmOf } from "@/lib/utm";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Your kid has the talent. | Tapd" }, description: "Send Tapd their full game. Get back a highlight reel with their best plays, their name, and music, plus a recruiting page to send to college coaches." };

const STEPS = [
  ["Send the full game", "Upload it from a phone, camera or Hudl. Add their jersey number and color."],
  ["Get the highlights back", "Highlights ready within an hour. You check the plays and keep the best. If one got missed, you can add it."],
  ["Put it in front of coaches", "Finished reels and a recruiting page with film, grades and measurables on one link."],
] as const;

// Only things the app really does. Each one has a button or a rule behind it.
const RULES = [
  ["Delete film any time", "Remove a game, a reel or the whole athlete from your account. The file comes off our server right away."],
  ["Take the recruiting page down", "One button turns it off. The link stops working, and so do the reels on it. Turn it back on when you want."],
  ["You approve before any coach hears from us", "Under 18, no email goes to a college coach until a parent or guardian approves. You can take that back at any time."],
  ["Every email waits for you", "You read it, change it and approve it. Nothing is written to a coach behind your back."],
  ["Full games stay private", "Only your account can open them, unless you share a view-only link. Reset the link and the old one stops working."],
] as const;

export default async function Parents({ searchParams }: PageProps<"/parents">) {
  const utm = utmOf(await searchParams), s = sample(), season = PLANS.athlete;
  const cta = <StartLink role="player" utm={utm}>Get Their Highlight Reel</StartLink>;
  return (
    <SiteShell>
      <section className="relative isolate overflow-hidden bg-[#0a0a0a]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/athletes/girls-basketball-team-huddle-1280.webp" srcSet="/images/athletes/girls-basketball-team-huddle-640.webp 640w, /images/athletes/girls-basketball-team-huddle-1280.webp 1280w" sizes="100vw" alt="A basketball team in a huddle before a game" className="hero-shot absolute inset-0 -z-10 size-full object-cover object-[50%_62%]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,10,10,.78)_0%,rgba(10,10,10,.7)_42%,rgba(10,10,10,.94)_100%)] md:bg-[linear-gradient(90deg,rgba(10,10,10,.88)_0%,rgba(10,10,10,.55)_48%,rgba(10,10,10,.28)_100%)]" />
        <div className="wrap grid items-end gap-10 pt-10 pb-12 lg:grid-cols-[1.2fr_18rem] lg:pb-16">
          <div>
            <h1 className="poster text-[clamp(3.1rem,9vw,6rem)] leading-[0.86] text-balance uppercase">Your kid has the talent. College coaches just haven&apos;t seen it.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#f6f1ea]">Send Tapd their full game. Get back a highlight reel with their best plays, their name, and music, plus a recruiting page to send to college coaches.</p>
            <div className="mt-6">{cta}</div>
            <p className="mt-3 font-medium">Try your first game free. Finished reels from $9.</p>
            <p className="mt-1 text-sm text-[#f6f1ea]">Highlights ready within an hour. Live for basketball, girls and boys.</p>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#f6f1ea]">Already have highlights from Hudl, YouTube, or a phone? Drop them straight into Tapd. We use that film for college matching and outreach.</p>
          </div>
          <div><Phone><SampleReel id={s.reel} framed /></Phone><p className="mt-3 text-center text-sm font-semibold">Sample reel made from stock footage.</p></div>
        </div>
      </section>
      <section className="tone-light"><div className="wrap py-16 md:py-24"><h2 className="poster text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.88] uppercase">One full game in. A reel worth sending out.</h2>
        <ol className="mt-10 grid gap-8 lg:grid-cols-3">{STEPS.map(([t, x], i) => <li key={t} className="border-t-2 border-[#161310] pt-4"><span className="poster text-4xl text-[#c2410c]">{i + 1}</span><h3 className="mt-2 text-xl font-semibold">{t}</h3><p className="mt-2 leading-relaxed text-[#3d3832]">{x}</p></li>)}</ol>
        <p className="mt-8"><Link href="/sample?preview=1" prefetch={false} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">See a sample recruiting page</Link></p></div></section>
      <section id="your-rules" aria-labelledby="rules-title" className="bg-[#0a0a0a]"><div className="wrap py-16 md:py-24"><h2 id="rules-title" className="poster text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.88] uppercase">Your film, your rules.</h2>
        <ul className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">{RULES.map(([t, x]) => <li key={t} className="border-t-2 border-[#ff4d1a] pt-4"><h3 className="text-xl font-semibold">{t}</h3><p className="mt-2 leading-relaxed text-dim">{x}</p></li>)}</ul>
        <p className="mt-7"><Link href="/privacy" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Read the privacy page</Link></p></div></section>
      <section className="border-t border-white/15 bg-[#0a0a0a]"><div className="wrap py-16 md:py-24"><h2 className="poster text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.88] uppercase">Every level of college. Not just D1.</h2><p className="mt-4 max-w-2xl text-lg leading-relaxed">{MATCHING}</p><p className="mt-3 mb-8 max-w-2xl text-lg leading-relaxed text-dim">No one can promise a scholarship. We can give your kid everything they need to get seen and go after one.</p><Levels /></div></section>
      <section className="tone-light"><div className="wrap grid items-center gap-10 py-16 md:py-24 lg:grid-cols-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/athletes/family-bonding-with-football-1280.webp" alt="A family smiling together with a football" className="aspect-[4/3] w-full object-cover object-[50%_35%]" />
        <div>
          <h2 className="poster text-[clamp(2.6rem,5vw,4.4rem)] leading-[0.88] uppercase">We believe in your kid. Let&apos;s make college coaches see it.</h2>
          <dl className="mt-8 grid gap-6 sm:grid-cols-2"><div><dt className="font-semibold">One game</dt><dd><span className="poster text-7xl leading-none">${PLANS.first_game.once! / 100}</span> <span className="text-[#4e463e]">one time</span></dd></div>
            <div><dt className="font-semibold">All season</dt><dd><span className="poster text-7xl leading-none">${season.year! / 100}</span> <span className="text-[#4e463e]">/year</span><span className="block text-[#4e463e]">or ${season.month! / 100}/month</span></dd></div></dl>
          <p className="mt-6 text-[#3d3832]">{FREE}</p><p className="mt-3 text-[#3d3832]">{REFUND}</p><p className="mt-3 mb-6 text-[#3d3832]">Each plan includes unlimited games, subject to <Link href="/terms#fair-use" className="font-semibold underline underline-offset-4">fair use</Link>.</p>{cta}
        </div>
      </div></section>
    </SiteShell>
  );
}
