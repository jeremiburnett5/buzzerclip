"use client";
import Link from "next/link";
import { useRef } from "react";
import { Slide } from "./motion";
import { Punch } from "./punch";
import { useRole, useStart } from "./role";

const SIDES = [
  { id: "players", tab: "Players & Parents", title: "Take recruiting into your own hands tonight.",
    steps: [["Drop in any game", "Hudl MP4s, gym cameras, or iPhone film from the stands."], ["Tap your best plays", "One pass builds your 16:9 coach reel and 9:16 TikTok cut together."], ["Send it to real programs", "Share your recruiting page and send film-first emails, with 1,300+ programs to pick from."]],
    punch: "Hudl waits for your school to buy a team plan. Have your film ready to send tonight for __$9__.", cta: "Build My First Reel Now", role: "player" },
  { id: "teams", tab: "Coaches & Teams", title: "Run varsity, JV, and freshman film for $699/yr.",
    steps: [["Import your roster in 30 seconds", "Paste from MaxPreps, drop a CSV, or snap a scorebook photo."], ["Tag with keys 1–9", "Pick the jersey, hit the play key, and finish breakdowns without overnight waits."], ["Every player leaves with tape", "Build college reels for the whole roster so parents stop chasing clips."]],
    punch: "Full-program film room for __$699 a year__. Hudl high school plans run $1,500–$4,000.", cta: "Open Coach Film Room", role: "coach" },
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
