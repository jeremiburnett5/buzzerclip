import { all } from "@/lib/db";
import { matchPrograms } from "@/lib/match";
import { clock, playType, type PlayType, type Program } from "@/lib/types";
import { Mark } from "./logo";

const SAMPLE = { height: `6'2"`, position: "PG", gpa: 3.6, state: "VA", squad: "men" as const };
const PLAYS: [PlayType, string, number][] = [["three", "3", 41], ["assist", "3", 96], ["steal", "11", 152], ["finish", "3", 158], ["turnover", "24", 204], ["block", "24", 251], ["big", "3", 290]];

function Court({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <g fill="none" stroke="#fafafa" strokeOpacity=".22" strokeWidth="1.5">
        <path d="M10 10h300v160H10zM160 10v160M10 60h58v60H10M310 60h-58v60h58M10 22h42a68 68 0 0 1 0 136H10M310 22h-42a68 68 0 0 0 0 136h42" />
        <circle cx="160" cy="90" r="22" /><circle cx="68" cy="90" r="20" /><circle cx="252" cy="90" r="20" />
      </g>
      <path d="M176 128C205 120 214 72 238 48" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeDasharray="5 4" />
      {[[176, 128, 3], [205, 56, 11], [262, 130, 24], [222, 100, 5], [286, 88, 32]].map(([x, y, n]) => <g key={n}>
        <circle cx={x} cy={y} r="9" fill={n === 3 ? "#7c3aed" : "#18181b"} stroke="#fafafa" strokeOpacity={n === 3 ? 1 : 0.5} />
        <text x={x} y={y + 3.6} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fafafa" fontFamily="Barlow Condensed">{n}</text></g>)}
    </svg>
  );
}

/** Drawn with the app's own styles and scorer. Every name in it is a sample. */
export function Showcase() {
  const top = matchPrograms(SAMPLE, all<Program>("SELECT * FROM programs")).slice(0, 5);
  return (
    <section id="film-room" className="border-t border-line py-20 sm:py-28">
      <h2 className="max-w-3xl font-display text-5xl leading-none font-bold sm:text-6xl">One game in. Two reels and a college list out.</h2>
      <div className="mt-12 grid grid-cols-1 gap-x-4 gap-y-12 lg:grid-cols-[1.35fr_1fr_1fr]">
        <Step title="Game film" text="Tap a jersey, tap the play. Tapd reaches back and clips it.">
          <div className="bg-black"><Court className="block aspect-video w-full" /></div>
          <div className="relative h-10 border-y border-line bg-ink">
            {PLAYS.map(([t, , at]) => <span key={at} className="absolute inset-y-1.5 w-1 rounded-sm" style={{ left: `${at / 3.2}%`, background: playType(t).color }} />)}
            <span className="absolute inset-y-0 w-px bg-chalk" style={{ left: "49%" }} /></div>
          <ul className="divide-y divide-line">{PLAYS.slice(0, 4).map(([t, n, at]) => <li key={at} className="flex h-10 items-center gap-3 px-4 text-sm">
            <span className="h-4 w-1 rounded-sm" style={{ background: playType(t).color }} /><span className="num w-6 text-base">{n}</span><span className="flex-1 font-semibold">{playType(t).label}</span><span className="num text-base text-dim">{clock(at)}</span></li>)}</ul>
        </Step>
        <Step title="Coach reel and social reel" text="16:9 with an intro card for coaches. 9:16 for Instagram and TikTok.">
          <div className="grid gap-4 p-4">
            <div className="relative flex aspect-video flex-col justify-center border-l-4 border-accent bg-ink px-5">
              <span className="num text-6xl leading-none text-accent">#3</span><span className="num mt-1 text-2xl leading-none">MARCUS HILL</span>
              <span className="mt-1.5 font-display text-sm font-semibold text-dim tabular-nums">PG | CLASS OF 2027 | 6&apos;2&quot; | 3.60 GPA</span></div>
            <div className="relative mx-auto flex aspect-[9/16] w-1/2 flex-col items-center justify-between overflow-hidden bg-black py-3">
              <Court className="absolute inset-0 h-full w-full" />
              <span className="num relative text-4xl leading-none">3PT</span>
              <span className="relative grid justify-items-center gap-1.5"><span className="num bg-accent px-2 py-1 text-lg leading-none">#3 HILL</span><span className="num text-xs text-white/55">TAPD</span></span></div>
          </div>
        </Step>
        <Step title="Matched colleges" text="Ranked by height for position, region and GPA, with a short email ready to send.">
          <ul className="divide-y divide-line">{top.map((m) => <li key={m.program.id} className="flex items-center gap-4 px-4 py-3.5">
            <span className="num w-9 text-3xl leading-none text-accent-hi">{m.score}</span>
            <span className="min-w-0"><span className="block truncate font-semibold">{m.program.name}</span><span className="block truncate text-sm text-dim">{m.program.division}, {m.program.conference}, {m.program.state}</span></span></li>)}</ul>
          <p className="border-t border-line p-4 text-sm text-dim">Sample player: 6&apos;2&quot; PG, 3.6 GPA, Virginia.</p>
        </Step>
      </div>
    </section>
  );
}

const Step = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <div className="flex min-w-0 flex-col"><h3 className="h2 flex items-center gap-2"><Mark className="size-5" />{title}</h3><p className="mt-2 mb-5 text-dim lg:min-h-18">{text}</p><div className="panel overflow-hidden">{children}</div></div>
);
