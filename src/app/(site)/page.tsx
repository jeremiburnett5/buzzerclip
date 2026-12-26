import Link from "next/link";
import { WithAccount } from "@/components/account";
import { DemoNote } from "@/components/demo-note";
import { Audience } from "@/components/audience";
import { Breakdown } from "@/components/breakdown";
import { Compare } from "@/components/compare";
import { Faq } from "@/components/home-copy";
import { Hero } from "@/components/hero";
import { Logo } from "@/components/logo";
import { Pricing } from "@/components/pricing";
import { OpenApp, RoleProvider } from "@/components/role";
import { Pillars } from "@/components/showcase";
import { Waitlist } from "@/components/waitlist";
import { sample } from "@/lib/sample";

export const dynamic = "force-dynamic";

export default function Landing() {
  const s = sample(), page = s.player ? `/p/${s.player.slug}?preview=1` : "/athlete";
  const film = s.game ? `/games/${s.game.id}` : "/dashboard?role=coach";
  return (
    <WithAccount><RoleProvider>
      <DemoNote />
      <header className="sticky top-0 z-20 bg-ink/95">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link href="/" aria-label="Tapd home"><Logo /></Link>
          <nav className="flex items-center gap-4 text-sm font-semibold sm:gap-8 sm:text-base">
            <a href="#how" className="hidden py-3 text-chalk/75 hover:text-chalk md:block">How It Works</a>
            {s.player && <Link href={page} className="hidden py-3 whitespace-nowrap text-chalk/75 hover:text-chalk sm:block">Sample Page</Link>}
            <a href="#pricing" className="hidden py-3 text-chalk/75 hover:text-chalk min-[480px]:block">Pricing</a>
            <OpenApp />
          </nav>
        </div>
      </header>
      <main>
        <Hero page={page} film={film} plays={s.tags.length} score={s.top[0]?.score} matches={s.player ? `/outreach/${s.player.id}` : "/athlete"} name={s.player?.name ?? "Marcus Hill"} line={`${s.looks.height} ${s.looks.position} · ${s.looks.gpa} GPA`} />
        <Audience />
        <Breakdown film={film} />
        <Pillars s={s} page={page} />
        <Compare />
        <Pricing />
        <Faq />
        <section className="bg-ink" aria-labelledby="sports">
          <div className="wrap flex flex-col justify-between gap-8 py-14 lg:flex-row lg:items-center">
            <h2 id="sports" className="display">Live for basketball.<br />Football, soccer &amp; volleyball next.</h2>
            <Waitlist />
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 bg-ink"><div className="wrap flex flex-wrap items-center justify-between gap-4 py-10 text-dim"><Logo /><span>Built for high school and AAU hoops. Players shown are samples. Photos from Pexels.</span></div></footer>
    </RoleProvider></WithAccount>
  );
}
