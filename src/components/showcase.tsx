import Link from "next/link";
import type { sample } from "@/lib/sample";
import { playType } from "@/lib/types";
import { Arrow, Play } from "./icons";
import { CountUp, Fill, Reveal } from "./motion";
import { Photo } from "./photo";
import { Punch } from "./punch";

type Sample = ReturnType<typeof sample>;

function Pillar({ title, text, points, cta, href, flip, band, wide, children }: { title: string; text: string; points: string[]; cta: string; href: string; flip?: boolean; band?: boolean; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className={`overflow-hidden ${band ? "bg-band" : "bg-ink"}`}>
      <div className="wrap grid items-center gap-10 py-14 md:py-24 lg:py-28 md:gap-14 lg:grid-cols-12 lg:gap-16">
        <div className={`${wide ? "lg:col-span-4" : "lg:col-span-5"} ${flip ? "lg:order-2" : ""}`}>
          <h2 className="display">{title}</h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-dim md:mt-6"><Punch>{text}</Punch></p>
          <ul className="bullets mt-6 text-lg md:mt-8">{points.map((p) => <li key={p}>{p}</li>)}</ul>
          <Link href={href} className="btn btn-lg mt-8 w-full sm:w-auto md:mt-10">{cta}<Arrow /></Link>
        </div>
        <Reveal className={`relative isolate min-w-0 ${wide ? "lg:col-span-8" : "lg:col-span-7"}`}>
          {children}</Reveal>
      </div>
    </section>
  );
}

const Badge = ({ size, children }: { size: string; children: React.ReactNode }) => <p className="flex flex-wrap items-center gap-x-2 rounded-md border border-white/10 bg-ink/90 px-3 py-2 text-xs font-semibold sm:text-sm"><span className="stat text-accent-hi">{size}</span>{children}</p>;

export function Pillars({ s, page }: { s: Sample; page: string }) {
  const length = s.game?.duration || 240, plays = new Map<string, number>();
  for (const t of s.tags) if (t.jersey) plays.set(t.jersey, (plays.get(t.jersey) ?? 0) + 1);
  const jerseys = [...plays].sort((a, b) => b[1] - a[1]), most = jerseys[0]?.[1] ?? 1;
  return (
    <>
      <Pillar band title="One tape for college coaches. One tape for TikTok." cta="Build My First Reel Now" href="/athlete?new"
        text="Coaches want **clean 16:9 film** with your height, GPA, and jersey up front. Social wants vertical 9:16 cuts. Tap your plays once and export both without paying an editor __$150 a game__."
        points={["Clean 16:9 coach reel with your measurables and GPA intro card", "Vertical 9:16 cut built for TikTok and Instagram Reels", "Your starred plays lead off the reel"]}>
        <div className="relative pb-24 sm:pr-24 sm:pb-20">
          <Photo name="game-action" alt="A player dunking over two defenders" at="50% 15%" className="flex aspect-video items-end p-4 sm:p-6">
            <Badge size="16:9"><span>Coach reel<span className="hidden sm:inline"> with intro card</span></span></Badge></Photo>
          <Photo name="social-action" alt="A player dribbling in front of a crowd" at="58% 50%" className="absolute! right-0 bottom-0 flex aspect-[9/16] w-[38%] max-w-60 items-end p-2.5 shadow-2xl shadow-black sm:w-[32%]">
            <Badge size="9:16">Vertical reel</Badge></Photo>
        </div>
      </Pillar>

      <Pillar flip wide title="The film room your staff knows. Half the price of Hudl." cta={s.game ? "Explore Demo Film Room" : "Open the film room"} href={s.game ? `/games/${s.game.id}` : "/dashboard?role=coach"}
        text="Timeline scrubbing, jersey filters, and 1–9 hotkeys for **less than half of Hudl**. __Import your roster in 30 seconds__: paste from MaxPreps, upload a CSV, or snap a scorebook photo."
        points={["Works with Hudl MP4s, camcorders, and phones", "Tag live from the bench or after the buzzer", "Every clip sorted by jersey and play type"]}>
        <div className="overflow-hidden rounded-lg border border-white/10 bg-panel shadow-2xl shadow-black lg:[transform:perspective(1400px)_rotateY(-5deg)_rotateX(2deg)]">
          <div className="grid sm:grid-cols-[minmax(0,1fr)_13rem]">
            <div className="min-w-0">
              <Photo name="film-room" alt="A player finishing at the rim in an indoor gym" at="50% 30%" className="flex aspect-[4/3] items-end rounded-none border-0 p-4 sm:aspect-video">
                <p className="flex items-center gap-3 rounded-md bg-ink/90 py-1.5 pr-3 pl-1.5 text-sm font-semibold"><span className="grid size-8 place-items-center rounded bg-accent [&_svg]:size-4"><Play /></span>Finish</p></Photo>
              <div className="relative h-14 bg-ink" aria-hidden="true">
                {s.tags.map((t) => <span key={t.id} className="absolute inset-y-2.5 min-w-1 rounded-sm" style={{ left: `${(t.start / length) * 100}%`, width: `${((t.end - t.start) / length) * 100}%`, background: `${playType(t.type).color}55`, borderLeft: `3px solid ${playType(t.type).color}` }} />)}</div>
              <div className="flex flex-wrap gap-1.5 p-4" aria-hidden="true">{["All", ...jerseys.map(([j]) => j)].map((j, i) => <span key={j} className={`num grid h-9 min-w-10 place-items-center rounded-md px-2.5 text-base leading-none ${i ? "bg-white/8" : "bg-accent"}`}>{j}</span>)}</div>
            </div>
            <div className="border-t border-white/10 p-5 sm:border-t-0 sm:border-l">
              <p className="font-semibold">Plays by jersey</p>
              <ul className="mt-4 grid gap-3.5">{jerseys.slice(0, 7).map(([j, n]) => <li key={j} className="grid grid-cols-[2rem_1fr_1.25rem] items-center gap-2"><span className="num leading-none">{j}</span><span className="h-1.5 rounded-sm bg-white/8"><span className="block h-full rounded-sm bg-accent-hi" style={{ width: `${(n / most) * 100}%` }} /></span><span className="stat text-right text-sm text-dim">{n}</span></li>)}</ul>
            </div>
          </div>
        </div>
      </Pillar>

      <Pillar band title="Stop sending blind DMs to schools that never open them." cta="View Sample Recruiting Page" href={page}
        text="It's easy to burn junior year emailing big-name D1s that aren't recruiting your spot. Tapd scores your height, position, and GPA across **1,300+ D1, D2, D3, NAIA, and JUCO programs**, then drafts short, film-first emails __under 75 words__."
        points={["1,300+ programs from D1 to JUCO, men's or women's", "Your film link leads every email", "See when your recruiting page gets viewed"]}>
        <ol className="overflow-hidden rounded-lg border border-white/10 bg-panel shadow-2xl shadow-black">
          {s.top.map((m) => <li key={m.program.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 px-6 py-5 not-first:border-t not-first:border-line sm:px-8">
            <span className="min-w-0"><span className="block text-lg leading-tight font-semibold sm:text-xl">{m.program.name}</span><span className="mt-0.5 block text-dim">{m.program.division}, {m.program.conference}, {m.program.state}</span></span>
            <span className="stat text-3xl leading-none"><CountUp value={m.score} /><span className="text-base text-dim"> / 100</span></span>
            <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/8"><Fill percent={m.score} className="rounded-full bg-accent-hi" /></span></li>)}
        </ol>
      </Pillar>
    </>
  );
}
