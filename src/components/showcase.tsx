import Link from "next/link";
import type { sample } from "@/lib/sample";
import { playType } from "@/lib/types";
import { Arrow } from "./icons";
import { CountUp, Fill, Reveal } from "./motion";
import { Photo, PlayTags } from "./photo";

type Sample = ReturnType<typeof sample>;

function Pillar({ title, text, points, cta, href, flip, band, extra, children }: { title: string; text: string; points: string[]; cta: string; href: string; flip?: boolean; band?: boolean; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={band ? "bg-band" : "bg-ink"}>
      <div className="wrap grid items-center gap-12 py-24 lg:min-h-[46rem] lg:grid-cols-12 lg:gap-16 lg:py-28">
        <div className={`lg:col-span-5 ${flip ? "lg:order-2" : ""}`}>
          <h2 className="display text-5xl sm:text-6xl xl:text-7xl">{title}</h2>
          <p className="mt-6 max-w-lg text-xl text-dim">{text}</p>
          <ul className="mt-8 grid gap-3 text-lg">{points.map((p) => <li key={p} className="flex gap-3"><span className="mt-2.5 h-1 w-4 shrink-0 bg-accent-hi" />{p}</li>)}</ul>
          {extra}
          <Link href={href} className="btn btn-lg mt-10">{cta}<Arrow /></Link>
        </div>
        <Reveal className="min-w-0 lg:col-span-7">{children}</Reveal>
      </div>
    </section>
  );
}

const Format = ({ name, size }: { name: string; size: string }) => <p className="leading-tight font-semibold sm:text-lg">{name}<span className="stat block text-sm text-chalk/80">{size}</span></p>;

export function Pillars({ s, page }: { s: Sample; page: string }) {
  const length = s.game?.duration || 240;
  return (
    <>
      <Pillar band title="A coach reel and a social reel from the same taps" cta="Start a profile" href="/athlete?new"
        text="Tap a jersey, tap the play. Tapd reaches back a few seconds, clips it and builds both videos."
        points={["16:9 for college coaches, with an intro card", "9:16 for Instagram and TikTok, up to 60 seconds", "Star the best plays to put them first"]}>
        <div className="relative pb-24 sm:pr-24 sm:pb-20">
          <Photo name="game-action" alt="A player dunking over two defenders" at="50% 15%" className="flex aspect-video items-end p-4 sm:p-6">
            <Format name="Coach reel" size="16:9" /></Photo>
          <Photo name="social-action" alt="A player dribbling in front of a crowd" at="58% 50%" className="absolute! right-0 bottom-0 flex aspect-[9/16] w-[38%] max-w-60 items-end p-4 shadow-2xl shadow-black sm:w-[32%]">
            <Format name="Social reel" size="9:16" /></Photo>
        </div>
      </Pillar>

      <Pillar flip title="The film room coaches already know" cta={s.game ? "Explore Demo Film Room" : "Open the film room"} href={s.game ? `/games/${s.game.id}` : "/dashboard"}
        text="Timeline, jersey filters and one-key tagging, with reels for the whole roster."
        extra={<>
          <p className="mt-8 max-w-lg text-lg font-semibold">Works with your existing Hudl exports or sideline phone video—no retraining your staff.</p>
          <p className="mt-7 flex flex-wrap items-end gap-x-4 gap-y-2"><span className="num text-6xl leading-[0.8] font-extrabold">$799<span className="text-3xl">/year</span></span><span className="text-dim">Hudl charges $1,500–$4,000/year</span></p></>}
        points={["Upload a game or record from the sideline", "Tag with keys 1 to 9", "Every play broken down by player"]}>
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-panel shadow-2xl shadow-black">
          <Photo name="film-room" alt="A player finishing at the rim in an indoor gym" at="50% 30%" className="flex aspect-[4/3] items-end rounded-b-none border-0 p-5 sm:aspect-video"><PlayTags ids={["finish"]} on="finish" /></Photo>
          <div className="relative h-14 bg-ink" aria-hidden="true">
            {s.tags.map((t) => <span key={t.id} className="absolute inset-y-2.5 min-w-1 rounded-sm" style={{ left: `${(t.start / length) * 100}%`, width: `${((t.end - t.start) / length) * 100}%`, background: `${playType(t.type).color}55`, borderLeft: `3px solid ${playType(t.type).color}` }} />)}</div>
          <ul className="grid sm:grid-cols-2">{s.tags.slice(2, 8).map((t) => <li key={t.id} className="flex h-12 items-center gap-3 px-5">
            <span className="h-5 w-1 rounded-sm" style={{ background: playType(t.type).color }} /><span className="num w-7 text-xl">{t.jersey}</span><span className="flex-1 font-semibold">{playType(t.type).label}</span></li>)}</ul>
        </div>
      </Pillar>

      <Pillar band title="College programs that fit, with the email written" cta="View Sample Recruiting Page" href={page}
        text="Every program gets a score for height at the position, region and academics. Then Tapd drafts the note."
        points={["D1, D2, D3, NAIA and JUCO, men's and women's", "Under 75 words, film link first", "See when coaches view your recruiting page"]}>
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
