import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { HeroReel } from "@/components/hero-reel";
import { Logo } from "@/components/logo";
import { Pricing } from "@/components/pricing";
import { Pillars } from "@/components/showcase";
import { Waitlist } from "@/components/waitlist";
import { sample } from "@/lib/sample";

export const dynamic = "force-dynamic";

export default function Landing() {
  const s = sample(), page = s.player ? `/p/${s.player.slug}?preview=1` : "/athlete";
  return (
    <>
      <DemoNote />
      <header className="sticky top-0 z-20 bg-ink/95">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link href="/" aria-label="Tapd home"><Logo /></Link>
          <nav className="flex items-center gap-4 text-sm font-semibold sm:gap-8 sm:text-base">
            <a href="#how" className="hidden py-3 text-chalk/75 hover:text-chalk md:block">How It Works</a>
            {s.player && <Link href={page} className="hidden py-3 text-chalk/75 hover:text-chalk min-[480px]:block">Sample Page</Link>}
            <a href="#pricing" className="py-3 text-chalk/75 hover:text-chalk">Pricing</a>
            <Link href="/dashboard" className="btn btn-go btn-sm sm:h-10">Open App</Link>
          </nav>
        </div>
      </header>
      <main>
        <section className="glow overflow-hidden">
          <div className="wrap grid items-center gap-12 pt-14 pb-24 lg:min-h-[min(calc(100svh-4rem),58rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:py-16">
            <div>
              <h1 className="display text-[clamp(3.5rem,6.6vw,7.25rem)]">From game film to college coaches in minutes.</h1>
              <p className="mt-7 max-w-xl text-xl text-dim">Parents or coaches tap the plays. Tapd cuts the reels.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/athlete?new" className="btn btn-go btn-lg">Start Free Preview</Link>
                {s.player && <Link href={page} className="btn btn-lg">See Live Recruiting Page</Link>}
              </div>
            </div>
            <div className="relative min-w-0">
              {s.coach && s.player ? <HeroReel reelId={s.coach.id} clips={s.clips} player={s.player.name} />
                : <div className="grid aspect-video place-items-center rounded-xl bg-panel"><span className="num text-[10rem] leading-none text-accent">3</span></div>}
              <Link href={s.player ? `/outreach/${s.player.id}` : "/athlete"} className="mt-6 flex items-center gap-5 rounded-xl bg-raise p-5 transition-colors hover:bg-[#25252d] sm:ml-auto sm:max-w-sm">
                <span className="num text-6xl leading-none text-accent-hi">{s.strong}</span>
                <span><span className="block text-lg leading-tight font-semibold">College Matches Found</span><span className="mt-1 block text-dim">Scored 85 or higher for this 6&apos;2&quot; point guard</span></span></Link>
            </div>
          </div>
        </section>
        <Pillars s={s} page={page} />
        <section className="bg-accent" aria-labelledby="sports">
          <div className="wrap flex flex-col justify-between gap-8 py-14 lg:flex-row lg:items-center">
            <h2 id="sports" className="display text-4xl sm:text-5xl">Live for basketball.<br />Football, soccer &amp; volleyball next.</h2>
            <Waitlist />
          </div>
        </section>
        <Pricing />
      </main>
      <footer className="bg-band"><div className="wrap flex flex-wrap items-center justify-between gap-4 py-10 text-dim"><Logo /><span>Built for high school and AAU hoops. Players and film shown are samples.</span></div></footer>
    </>
  );
}
