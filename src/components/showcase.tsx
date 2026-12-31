import Link from "next/link";
import type { AlbumClip } from "@/lib/albums";
import type { sample } from "@/lib/sample";
import { AlbumPreview } from "./album-preview";
import { Arrow } from "./icons";
import { Levels } from "./levels";
import { CountUp, Fill, Reveal } from "./motion";
import { Photo } from "./photo";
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
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-dim md:mt-6"><Punch>{"D1 is one door. There are hundreds more. Tapd compares your height, position and grades with **1,300+ college basketball programs** and helps you write to the staffs that fit."}</Punch></p>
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

/** Film for coaches. Kept apart from recruiting on purpose. */
export function TeamFilm({ clips, film, href }: { clips: AlbumClip[]; film: boolean; href: string }) {
  return (
    <section id="albums" aria-labelledby="albums-title" className="overflow-hidden bg-ink"><div className="wrap py-14 md:py-24 lg:py-28">
      <p className="font-medium text-dim">For coaches</p>
      <div className="mt-3 grid gap-5 lg:grid-cols-2 lg:gap-16"><h2 id="albums-title" className="display">Know what&apos;s coming. Then take it away.</h2>
        <p className="text-lg leading-relaxed text-dim">Upload the opponent&apos;s full basketball game and pick their jersey color. Tapd sorts how they score, where they turn it over and when they run. Press play and walk your team through it.</p></div>
      <Reveal className="mt-8 min-w-0 md:mt-12"><AlbumPreview clips={clips} film={film} /></Reveal>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4"><p className="max-w-2xl text-dim">Scouting stays in your coach account. It never shows on a player&apos;s recruiting page.</p>
        <Link href={href} className="btn btn-lg w-full sm:w-auto">Open the Sample Film Room<Arrow /></Link></div>
      <Aau />
    </div></section>
  );
}

export function Aau() {
  return (
    <div className="mt-14 grid overflow-hidden rounded-xl border border-white/10 bg-panel md:mt-20 md:grid-cols-2">
      <Photo name="athletes/teen-boys-outdoor-basketball" alt="Players jumping for a ball at an outdoor court" at="50% 50%" className="aspect-[3/2] rounded-none border-0 md:aspect-auto md:min-h-80" />
      <div className="self-center p-6 sm:p-10"><p className="font-medium text-dim">AAU, club and travel teams</p>
        <h3 className="mt-2 text-2xl leading-tight font-bold tracking-[-0.02em] text-balance sm:text-3xl">Every player on your team gets a highlight reel.</h3>
        <p className="mt-4 text-lg leading-relaxed text-dim">Not only your leading scorer. The kid who takes the charge gets one too, plus a recruiting page to send with it.</p></div>
    </div>
  );
}
