import Link from "next/link";
import { directoryLine } from "@/lib/directory";
import type { sample } from "@/lib/sample";
import { Arrow } from "./icons";
import { Levels } from "./levels";
import { CountUp, Fill, Reveal } from "./motion";
import { Punch } from "./punch";

type Sample = ReturnType<typeof sample>;

/** Recruiting, for players and parents. */
export function Recruiting({ s, page }: { s: Sample; page: string }) {
  return (
    <section id="recruiting" aria-labelledby="recruiting-title" className="overflow-hidden bg-band"><div className="wrap py-14 md:py-24 lg:py-28">
      <div className="grid items-center gap-10 md:gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="font-medium text-dim">For players and parents</p>
          <h2 id="recruiting-title" className="display mt-3">There&apos;s a roster out there that needs you.</h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-dim md:mt-6"><Punch>{directoryLine() ? `Every college program in the nation, D1 to JUCO, NAIA and HBCUs. Tapd matches you with the coaches who fit your game and gets your film in front of them. **${directoryLine()!.programs.toLocaleString("en-US")} basketball programs** are in the directory, with **${directoryLine()!.coaches.toLocaleString("en-US")}** staffs read from the schools' own sites.` : "D1 is one door. There are hundreds more. Tapd compares your height, position and grades with college basketball programs and helps you write to the staffs that fit."}</Punch></p>
          <ul className="bullets mt-6 text-lg md:mt-8">{["Women's and men's programs, D1 to junior college, including HBCUs", "Short email drafts that lead with your film", "See when your recruiting page is viewed"].map((x) => <li key={x}>{x}</li>)}</ul>
          <Link href={page} className="btn btn-lg mt-8 w-full sm:w-auto md:mt-10">View Sample Recruiting Page<Arrow /></Link>
        </div>
        <Reveal className="min-w-0 lg:col-span-7"><ol aria-label="Sample college matches" className="overflow-hidden rounded-lg border border-white/10 bg-panel shadow-2xl shadow-black">
          {s.top.map((m) => <li key={m.program.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 px-5 py-5 not-first:border-t not-first:border-line sm:px-8">
            <span className="min-w-0"><span className="block text-lg leading-tight font-semibold sm:text-xl">{m.program.name}</span><span className="mt-0.5 block text-dim">{m.program.division}, {m.program.conference}, {m.program.state}</span></span>
            <span className="stat text-3xl leading-none"><CountUp value={m.score} /><span className="text-base text-dim"> / 100</span></span>
            <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/8"><Fill percent={m.score} className="rounded-full bg-accent-hi" /></span></li>)}
        </ol><p className="mt-3 text-sm text-dim">Sample matches for a made-up player. A score shows fit, not interest from a school.</p></Reveal>
      </div>
      <h3 className="mt-14 mb-5 text-2xl font-bold tracking-[-0.02em] md:mt-20">Every level of college. Every kind of athlete.</h3>
      <Levels />
      <p className="mt-5 max-w-3xl leading-relaxed text-dim">A scholarship is a chance you go after, and nobody honest can promise you one. What we can do is give you everything you need to get seen and go after it.</p>
    </div></section>
  );
}
