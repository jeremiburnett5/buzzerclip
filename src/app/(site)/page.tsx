import Link from "next/link";
import { DemoNote } from "@/components/demo-note";
import { Audience } from "@/components/audience";
import { Breakdown } from "@/components/breakdown";
import { Compare } from "@/components/compare";
import { Faq } from "@/components/home-copy";
import { Logo } from "@/components/logo";
import { Depth } from "@/components/motion";
import { Photo } from "@/components/photo";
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
              <p className="max-w-lg text-xs leading-relaxed font-semibold tracking-[0.14em] text-accent-hi uppercase sm:text-sm">While other players wait days for film, yours is already in a coach&apos;s inbox.</p>
              <h1 className="display mt-5 text-[clamp(3.5rem,6.4vw,6.75rem)]">From game film to college coaches in minutes.</h1>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-dim"><b className="font-semibold text-chalk">Your coach doesn&apos;t have to buy Hudl.</b> Recruiting agencies can charge $2,000+. Editors can charge $150 a game. Upload your film, tap the plays, and leave with your coach reel, 9:16 social cut, recruiting page, and matched college programs tonight.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/athlete?new" className="btn btn-go btn-lg">Build My First Reel Now</Link>
                {s.player && <Link href={page} className="btn btn-lg">View Sample Recruiting Page</Link>}
              </div>
            </div>
            <div className="group relative isolate min-w-0 pt-5 pb-16 sm:px-8 sm:pb-14">
              <div aria-hidden className="absolute -inset-x-10 inset-y-0 -z-10 bg-[radial-gradient(closest-side,rgba(124,58,237,0.38),transparent)]" />
              <Photo eager deep name="hero-dunk" alt="A player hanging from the rim after a dunk" at="50% 9%" className="aspect-[4/5] shadow-2xl shadow-black sm:aspect-[5/4]" />
              <Depth by={14} className="absolute top-0 left-3 sm:left-0">
                <p className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-raise px-4 py-3 text-sm font-semibold shadow-xl shadow-black transition-transform duration-300 ease-out group-hover:-translate-y-1"><span className="size-2 rounded-full bg-accent-hi" /><span><span className="stat">16:9 + 9:16</span> Export Ready</span></p></Depth>
              {s.top[0] && <Depth by={30} className="absolute top-[34%] right-3 sm:right-0">
                <Link href={`/outreach/${s.player?.id ?? ""}`} className="block rounded-lg bg-accent px-4 py-3 shadow-xl shadow-black transition-[translate,background-color] duration-300 ease-out group-hover:-translate-y-1.5 hover:bg-accent-hi"><span className="num text-4xl leading-none">{s.top[0].score}<span className="text-xl">/100</span></span><span className="block text-sm font-semibold">Match</span></Link></Depth>}
              <Depth by={-18} className="absolute inset-x-3 bottom-0 sm:right-auto sm:left-16 sm:w-[25rem]">
                <Link href={page} className="flex items-center gap-4 rounded-lg border border-white/10 bg-raise p-3 shadow-2xl shadow-black transition-[translate,background-color] duration-300 ease-out group-hover:-translate-y-1 hover:bg-[#25252d] sm:gap-5 sm:p-4">
                  <Photo eager name="athlete-portrait" alt="" at="50% 24%" className="size-20 shrink-0 rounded-md sm:size-24" zoom />
                  <span className="min-w-0"><span className="block text-xl leading-tight font-semibold">{s.player?.name ?? "Marcus Hill"}</span>
                    <span className="stat mt-1.5 block text-sm text-dim">{s.looks.height} {s.looks.position} · {s.looks.gpa} GPA</span>
                    <span className="mt-1.5 block text-sm text-dim">Sample recruiting page</span></span></Link></Depth>
            </div>
          </div>
        </section>
        <Audience />
        <Breakdown film={s.game ? `/games/${s.game.id}` : "/dashboard"} />
        <Pillars s={s} page={page} />
        <Compare />
        <Pricing />
        <Faq />
        <section className="bg-ink" aria-labelledby="sports">
          <div className="wrap flex flex-col justify-between gap-8 py-14 lg:flex-row lg:items-center">
            <h2 id="sports" className="display text-3xl sm:text-4xl">Live for basketball.<br />Football, soccer &amp; volleyball next.</h2>
            <Waitlist />
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 bg-ink"><div className="wrap flex flex-wrap items-center justify-between gap-4 py-10 text-dim"><Logo /><span>Built for high school and AAU hoops. Players shown are samples. Photos from Pexels.</span></div></footer>
    </>
  );
}
