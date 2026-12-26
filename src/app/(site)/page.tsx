import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { Faq, HowItWorks } from "@/components/home-copy";
import { Logo } from "@/components/logo";
import { Photo, PlayTags } from "@/components/photo";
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
              <p className="mt-7 max-w-xl text-xl text-dim">Upload a game and tap the plays. Tapd cuts your coach reel, builds your recruiting page, and matches you with college programs that fit.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/athlete?new" className="btn btn-go btn-lg">Start Free Preview</Link>
                {s.player && <Link href={page} className="btn btn-lg">View Sample Recruiting Page</Link>}
              </div>
            </div>
            <div className="min-w-0">
              <Photo eager deep name="hero-dunk" alt="A player hanging from the rim after a dunk" at="50% 9%" className="flex aspect-[4/5] items-end p-4 pb-16 shadow-2xl shadow-black sm:aspect-[5/4] sm:p-6 sm:pb-20">
                <PlayTags ids={["three", "steal", "finish", "assist"]} on="finish" />
              </Photo>
              <Link href={page} className="relative z-10 mx-3 -mt-12 flex items-center gap-4 rounded-2xl border border-white/10 bg-raise p-3 shadow-2xl shadow-black transition-colors hover:bg-[#25252d] sm:mr-6 sm:ml-auto sm:max-w-lg sm:gap-5 sm:p-4">
                <Photo eager name="athlete-portrait" alt="" at="50% 24%" className="size-24 shrink-0 rounded-xl sm:size-28" zoom />
                <span className="min-w-0">
                  <span className="block text-xl leading-tight font-semibold">{s.player?.name ?? "Marcus Hill"}</span>
                  <span className="stat mt-1 block text-sm text-dim">{s.looks.height} {s.looks.position} · {s.looks.gpa} GPA</span>
                  <span className="mt-3 flex flex-wrap gap-1.5">{s.top.slice(0, 3).map((m, i) => <span key={m.program.id} className={`h-7 items-center gap-1.5 rounded-full bg-white/8 px-2.5 text-xs whitespace-nowrap sm:text-sm ${i > 1 ? "hidden sm:inline-flex" : "inline-flex"}`}>{m.program.name}<span className="stat text-accent-hi">{m.score}</span></span>)}</span>
                </span>
              </Link>
            </div>
          </div>
        </section>
        <HowItWorks />
        <Pillars s={s} page={page} />
        <section className="bg-accent" aria-labelledby="sports">
          <div className="wrap flex flex-col justify-between gap-8 py-14 lg:flex-row lg:items-center">
            <h2 id="sports" className="display text-4xl sm:text-5xl">Live for basketball.<br />Football, soccer &amp; volleyball next.</h2>
            <Waitlist />
          </div>
        </section>
        <Pricing />
        <Faq />
      </main>
      <footer className="bg-ink"><div className="wrap flex flex-wrap items-center justify-between gap-4 py-10 text-dim"><Logo /><span>Built for high school and AAU hoops. Players shown are samples. Photos from Pexels.</span></div></footer>
    </>
  );
}
