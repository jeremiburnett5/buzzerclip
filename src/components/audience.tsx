"use client";
import Link from "next/link";
import { useRef } from "react";
import { Phone, Shot } from "./devices";
import { Slide } from "./motion";
import { Punch } from "./punch";
import { useRole, useStart } from "./role";

const SIDES = [
  { id: "players", tab: "Players & Parents", title: "Send the game. Get the reel. Go get seen.",
    steps: [["Send the full game", "Phone, camcorder or Hudl export. Add the jersey number and color."], ["Get the highlights back", "Highlights ready within an hour. Give them a quick look, keep the best, and get reels with their name and music. If one got missed, you can add it."], ["Put it in front of coaches", "Tapd matches you with programs that fit and helps you write to them. You approve every email before it's sent."]],
    punch: "We'll give it everything we've got to get you seen. __One full game is $9__.", cta: "Get My Highlight Reel", role: "player",
    shot: ["/images/product/recruit-phone.webp", "Maya Hill's sample recruiting page on a phone"] },
  { id: "teams", tab: "Coaches & Teams", title: "Stop losing your nights to film.",
    steps: [["Upload the opponent's full game", "Pick their jersey color and get back to coaching. Film cut in minutes."], ["Get it back in albums", "How they score, turnovers, fast breaks and top players, already sorted. If a play got missed, you can add it."], ["Walk in with a plan", "Play an album straight through with your team, or export it as one video. Everybody knows who they've got."]],
    punch: "Scouting albums for a team, and reels for up to 15 players, for __$349 a year__. Every team in your program for __$699__.", cta: "Scout Our Next Opponent", role: "coach",
    shot: ["/images/scouting/score-phone.webp", "The how they score album on a phone, for a sample opponent"] },
] as const;

/** Two versions of How It Works. Both are in the page, so search engines and screen readers get each one. */
export function Audience({ page }: { page?: boolean }) {
  const { role, pick: setRole } = useRole(), on = role === "coach" ? 1 : 0, start = useStart();
  const setOn = (i: number) => setRole(i ? "coach" : "player");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (i: number) => { setOn(i); tabs.current[i]?.focus(); };
  return (
    <section id="how" aria-label="How It Works" className="tone-light">
      <div className="wrap py-12 md:py-16">
        <div role="tablist" aria-label="Who is Tapd for?" className="grid max-w-lg grid-cols-2 border border-[#161310]/20 bg-[#fffdf8] p-1">
          {SIDES.map((s, i) => <button key={s.id} ref={(el) => { tabs.current[i] = el; }} role="tab" id={`tab-${s.id}`} aria-selected={on === i} aria-controls={`panel-${s.id}`} tabIndex={on === i ? 0 : -1}
            onClick={() => setOn(i)} onKeyDown={(e) => { const k = e.key; if (k === "ArrowRight" || k === "ArrowLeft") pick(1 - i); else if (k === "Home") pick(0); else if (k === "End") pick(1); else return; e.preventDefault(); }}
            className="relative isolate h-12 cursor-pointer px-2 text-sm font-semibold text-[#3d3832] transition-colors hover:text-[#161310] aria-selected:text-[#0a0a0a] sm:text-base">
            {on === i && <Slide group="audience" className="bg-[#ff4d1a]" />}{s.tab}</button>)}
        </div>
        <p className="mt-4 text-[#4e463e]">Automatic clipping is live for basketball and works best when the score is visible in the video. Support for more sports and more kinds of film is coming.</p>
        {SIDES.map((s, i) => <div key={s.id} role="tabpanel" id={`panel-${s.id}`} aria-labelledby={`tab-${s.id}`} hidden={on !== i}>
          <div className="mt-7 grid items-start gap-8 lg:grid-cols-[1fr_16rem] lg:gap-10">
            <div>
              <h2 className="poster max-w-3xl text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.88] uppercase">{s.title}</h2>
              <ol className="mt-6 grid gap-5 md:grid-cols-3">{s.steps.map(([title, text], n) => <li key={title} className="border-t-2 border-[#161310] pt-4">
                <span className="poster text-4xl leading-none text-[#c2410c]">{n + 1}</span>
                <h3 className="mt-2 text-xl leading-snug font-semibold">{title}</h3>
                <p className="mt-2 leading-relaxed text-[#3d3832]">{text}</p></li>)}</ol>
              <div className="mt-8 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <p className="max-w-3xl text-xl leading-snug font-semibold text-balance"><Punch light>{s.punch}</Punch></p>
                <Link href={start(s.role)} className="btn btn-go btn-lg w-full sm:w-auto">{s.cta}</Link></div>
            </div>
            <Phone className={page ? "" : "max-lg:hidden"}><Shot src={s.shot[0]} alt={s.shot[1]} width={390} height={844} /></Phone>
          </div>
        </div>)}
      </div>
    </section>
  );
}
