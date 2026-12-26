"use client";
import Link from "next/link";
import { useRef } from "react";
import { Slide } from "./motion";
import { useRole } from "./role";

const SIDES = [
  { id: "players", tab: "Players & Parents", title: "Your coach doesn't have to buy anything. Upload your own film tonight.",
    steps: [["Upload Hudl or iPhone film", "Or record live from the sideline."], ["Tap your plays", "Every tap auto-clips a 16:9 coach reel and a 9:16 social cut."], ["Publish your page & email matched programs", "Film first, under 75 words, with your GPA and measurables a tap away."]],
    punch: "Hudl locks players out unless their team buys a subscription. Tapd lets any player start tonight for $9.", cta: "Build My First Reel Now", href: "/athlete?new" },
  { id: "teams", tab: "Coaches & Teams", title: "Less than half the price of Hudl. Zero sales calls. Zero retraining.",
    steps: [["Upload game film or record live on the sideline", "Hudl exports, camcorder files and phone video all work."], ["Tag with keys 1–9 by jersey", "Pick the jersey, hit the key, keep watching."], ["Every player gets their own reel automatically", "Cut from the same tags, for the whole roster."]],
    punch: "Full team film room for $699/yr instead of $1,500–$4,000/yr—no sales form required.", cta: "Open the Film Room", href: "/dashboard?role=coach" },
];

/** Two versions of How It Works. Both are in the page, so search engines and screen readers get each one. */
export function Audience() {
  const { role, pick: setRole } = useRole(), on = role === "coach" ? 1 : 0;
  const setOn = (i: number) => setRole(i ? "coach" : "player");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (i: number) => { setOn(i); tabs.current[i]?.focus(); };
  return (
    <section id="how" aria-label="How It Works" className="bg-band">
      <div className="wrap py-24 lg:py-32">
        <div role="tablist" aria-label="Who is Tapd for?" className="grid max-w-lg grid-cols-2 rounded-lg border border-white/10 bg-ink p-1">
          {SIDES.map((s, i) => <button key={s.id} ref={(el) => { tabs.current[i] = el; }} role="tab" id={`tab-${s.id}`} aria-selected={on === i} aria-controls={`panel-${s.id}`} tabIndex={on === i ? 0 : -1}
            onClick={() => setOn(i)} onKeyDown={(e) => { const k = e.key; if (k === "ArrowRight" || k === "ArrowLeft") pick(1 - i); else if (k === "Home") pick(0); else if (k === "End") pick(1); else return; e.preventDefault(); }}
            className="relative isolate h-12 cursor-pointer rounded-md px-2 text-sm font-semibold text-chalk/75 transition-colors hover:text-chalk aria-selected:text-white sm:text-base">
            {on === i && <Slide group="audience" className="rounded-md bg-accent" />}{s.tab}</button>)}
        </div>
        {SIDES.map((s, i) => <div key={s.id} role="tabpanel" id={`panel-${s.id}`} aria-labelledby={`tab-${s.id}`} hidden={on !== i}>
          <h2 className="display mt-12 max-w-4xl text-4xl sm:text-5xl">{s.title}</h2>
          <ol className="mt-12 grid gap-4 lg:grid-cols-3 lg:gap-5">{s.steps.map(([title, text], n) => <li key={title} className="rounded-lg border border-white/10 bg-panel p-6 sm:p-8">
            <span className="num text-4xl leading-none text-accent-hi">0{n + 1}</span>
            <h3 className="mt-5 text-xl leading-snug font-semibold text-balance">{title}</h3>
            <p className="mt-2 leading-relaxed text-dim">{text}</p></li>)}</ol>
          <div className="mt-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <p className="max-w-3xl text-xl leading-snug font-semibold text-balance">{s.punch}</p>
            <Link href={s.href} className="btn btn-go btn-lg">{s.cta}</Link></div>
        </div>)}
      </div>
    </section>
  );
}
