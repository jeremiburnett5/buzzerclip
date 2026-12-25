import Link from "next/link";
import type { sample } from "@/lib/sample";
import { clock, playType } from "@/lib/types";
import { Arrow } from "./icons";
import { CountUp, Fill, Reveal } from "./motion";

type Sample = ReturnType<typeof sample>;

function Pillar({ title, text, points, cta, href, flip, band, id, children }: { title: string; text: string; points: string[]; cta: string; href: string; flip?: boolean; band?: boolean; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={band ? "bg-band" : "bg-ink"}>
      <div className="wrap grid items-center gap-12 py-24 lg:min-h-[46rem] lg:grid-cols-12 lg:gap-16 lg:py-28">
        <div className={`lg:col-span-5 ${flip ? "lg:order-2" : ""}`}>
          <h2 className="display text-5xl sm:text-6xl xl:text-7xl">{title}</h2>
          <p className="mt-6 max-w-lg text-xl text-dim">{text}</p>
          <ul className="mt-8 grid gap-3 text-lg">{points.map((p) => <li key={p} className="flex gap-3"><span className="mt-2.5 h-1 w-4 shrink-0 bg-accent-hi" />{p}</li>)}</ul>
          <Link href={href} className="btn btn-lg mt-10">{cta}<Arrow /></Link>
        </div>
        <Reveal className="min-w-0 lg:col-span-7">{children}</Reveal>
      </div>
    </section>
  );
}

const Still = ({ src, className }: { src?: string; className: string }) =>
  // eslint-disable-next-line @next/next/no-img-element
  src ? <img src={src} alt="" loading="lazy" className={`bg-black object-cover ${className}`} /> : <div className={`bg-raise ${className}`} />;

export function Pillars({ s, page }: { s: Sample; page: string }) {
  const p = s.player, length = s.game?.duration || 240, social = s.social && `/media/reel/${s.social.id}`;
  return (
    <>
      <Pillar band id="how" title="A coach reel and a social reel from the same taps" cta="Start a profile" href="/athlete?new"
        text="Tap a jersey, tap the play. Tapd reaches back a few seconds, clips it and builds both videos."
        points={["16:9 for college coaches, with an intro card", "9:16 for Instagram and TikTok, up to 60 seconds", "Star the best plays to put them first"]}>
        <div className="relative pb-10 pl-0 sm:pr-24">
          <div className="relative overflow-hidden rounded-xl bg-ink">
            <div className="flex aspect-video flex-col justify-center border-l-6 border-accent px-[7%]">
              <span className="num text-[clamp(3rem,9vw,7rem)] leading-[0.85] text-accent-hi">#{p?.jersey ?? 3}</span>
              <span className="display mt-2 text-[clamp(2rem,5vw,4rem)]">{p?.name ?? "Marcus Hill"}</span>
              <span className="stat mt-3 text-[clamp(0.7rem,1.4vw,1.125rem)] text-dim">PG, class of 2027, 6&apos;2&quot;, 3.60 GPA</span></div></div>
          <div className="absolute right-3 -bottom-2 w-[30%] max-w-56 overflow-hidden rounded-xl bg-black shadow-2xl shadow-black sm:right-0">
            {social ? <video src={social} poster={`${social}?poster`} muted loop playsInline autoPlay preload="none" aria-label="Sample social reel" className="block aspect-[9/16] w-full object-cover" /> : <Still className="aspect-[9/16] w-full" />}</div>
        </div>
      </Pillar>

      <Pillar flip title="The film room coaches already know" cta="Open the film room" href="/dashboard"
        text="Timeline, jersey filters and one-key tagging. The whole roster gets reels, and a full year costs $799."
        points={["Upload a game or record from the sideline", "Tag with keys 1 to 9", "Every play broken down by player"]}>
        <div className="overflow-hidden rounded-xl bg-panel shadow-2xl shadow-black">
          <Still src={s.game && `/media/game/${s.game.id}?poster`} className="aspect-video w-full" />
          <div className="relative h-14 bg-ink" aria-hidden="true">
            {s.tags.map((t) => <span key={t.id} className="absolute inset-y-2.5 min-w-1 rounded-sm" style={{ left: `${(t.start / length) * 100}%`, width: `${((t.end - t.start) / length) * 100}%`, background: `${playType(t.type).color}55`, borderLeft: `3px solid ${playType(t.type).color}` }} />)}
            <span className="absolute inset-y-0 left-[12.5%] w-0.5 bg-chalk" /></div>
          <ul className="grid sm:grid-cols-2">{s.tags.slice(2, 8).map((t) => <li key={t.id} className="flex h-12 items-center gap-3 px-5">
            <span className="h-5 w-1 rounded-sm" style={{ background: playType(t.type).color }} /><span className="num w-7 text-xl">{t.jersey}</span><span className="flex-1 font-semibold">{playType(t.type).label}</span><span className="stat text-dim">{clock(t.t)}</span></li>)}</ul>
        </div>
      </Pillar>

      <Pillar band title="College programs that fit, with the email written" cta="See a sample recruiting page" href={page}
        text="Every program gets a score for height at the position, region and academics. Then Tapd drafts the note."
        points={["D1, D2, D3, NAIA and JUCO, men's and women's", "Under 75 words, film link first", "See when your film gets opened"]}>
        <ol className="overflow-hidden rounded-xl bg-panel shadow-2xl shadow-black">
          {s.top.map((m) => <li key={m.program.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 px-6 py-5 not-first:border-t not-first:border-line sm:px-8">
            <span className="min-w-0"><span className="block text-lg leading-tight font-semibold sm:text-xl">{m.program.name}</span><span className="mt-0.5 block text-dim">{m.program.division}, {m.program.conference}, {m.program.state}</span></span>
            <span className="stat text-3xl leading-none"><CountUp value={m.score} /><span className="text-base text-dim"> / 100</span></span>
            <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/8"><Fill percent={m.score} className="rounded-full bg-accent-hi" /></span></li>)}
        </ol>
      </Pillar>
    </>
  );
}
