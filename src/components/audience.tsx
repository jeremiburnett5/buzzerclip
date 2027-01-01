"use client";
import Link from "next/link";
import { useRef } from "react";
import { Slide } from "./motion";
import { Punch } from "./punch";
import { useRole, useStart } from "./role";

const SIDES = [
  { id: "players", tab: "Players & Parents", title: "Send the game. Get the reel. Go get seen.",
    steps: [["Send the full game", "Phone, camcorder or Hudl export. Add the jersey number and color. Automatic clipping works best when the score is visible in the video."], ["Get the highlights back", "Highlights ready within an hour. Give them a quick look, keep the best, and get reels with their name and music. If one got missed, you can add it."], ["Put it in front of coaches", "Send the recruiting page to programs at every level: D1, D2, D3, NAIA, junior colleges and HBCUs."]],
    punch: "We'll give it everything we've got to get you seen. __One full game is $9__.", cta: "Get My Highlight Reel", role: "player" },
  { id: "teams", tab: "Coaches & Teams", title: "Stop losing your nights to film.",
    steps: [["Upload the opponent's full game", "Pick their jersey color and get back to coaching. Film cut in minutes. Automatic clipping works best when the score is visible in the video."], ["Get it back in albums", "How they score, turnovers, fast breaks and top players, already sorted. If a play got missed, you can add it."], ["Walk in with a plan", "Play an album straight through with your team, or export it as one video. Everybody knows who they've got."]],
    punch: "Scouting albums and player reels for your whole program, for __$699 a year__.", cta: "Scout Our Next Opponent", role: "coach" },
] as const;

/** Two versions of How It Works. Both are in the page, so search engines and screen readers get each one. */
export function Audience() {
  const { role, pick: setRole } = useRole(), on = role === "coach" ? 1 : 0, start = useStart();
  const setOn = (i: number) => setRole(i ? "coach" : "player");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (i: number) => { setOn(i); tabs.current[i]?.focus(); };
  return (
    <section id="how" aria-label="How It Works" className="bg-band">
      <div className="wrap py-14 md:py-24 lg:py-28">
        <div role="tablist" aria-label="Who is Tapd for?" className="grid max-w-lg grid-cols-2 rounded-lg border border-white/10 bg-ink p-1">
          {SIDES.map((s, i) => <button key={s.id} ref={(el) => { tabs.current[i] = el; }} role="tab" id={`tab-${s.id}`} aria-selected={on === i} aria-controls={`panel-${s.id}`} tabIndex={on === i ? 0 : -1}
            onClick={() => setOn(i)} onKeyDown={(e) => { const k = e.key; if (k === "ArrowRight" || k === "ArrowLeft") pick(1 - i); else if (k === "Home") pick(0); else if (k === "End") pick(1); else return; e.preventDefault(); }}
            className="relative isolate h-12 cursor-pointer rounded-md px-2 text-sm font-semibold text-chalk/75 transition-colors hover:text-chalk aria-selected:text-white sm:text-base">
            {on === i && <Slide group="audience" className="rounded-md bg-accent" />}{s.tab}</button>)}
        </div>
        <p className="mt-4 text-dim">Automatic clipping is live for basketball. Support for more sports and more kinds of film is coming.</p>
        {SIDES.map((s, i) => <div key={s.id} role="tabpanel" id={`panel-${s.id}`} aria-labelledby={`tab-${s.id}`} hidden={on !== i}>
          <h2 className="display mt-9 max-w-3xl md:mt-12">{s.title}</h2>
          <ol className="mt-7 grid gap-3 md:mt-12 md:gap-4 lg:grid-cols-3 lg:gap-5">{s.steps.map(([title, text], n) => <li key={title} className="grid grid-cols-[2rem_1fr] rounded-lg border border-white/10 bg-panel p-5 sm:block sm:p-8">
            <span className="num text-2xl leading-7 text-dim">{n + 1}</span>
            <div><h3 className="text-xl leading-snug font-semibold text-balance sm:mt-5">{title}</h3>
              <p className="mt-1.5 leading-relaxed text-dim sm:mt-2">{text}</p></div></li>)}</ol>
          <div className="mt-8 flex flex-col md:mt-10 items-start justify-between gap-6 lg:flex-row lg:items-center">
            <p className="max-w-3xl text-xl leading-snug font-semibold text-balance"><Punch>{s.punch}</Punch></p>
            <Link href={start(s.role)} className="btn btn-go btn-lg w-full sm:w-auto">{s.cta}</Link></div>
        </div>)}
      </div>
    </section>
  );
}
