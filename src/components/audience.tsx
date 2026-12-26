"use client";
import Link from "next/link";
import { useRef } from "react";
import { Slide } from "./motion";
import { Punch } from "./punch";
import { useRole } from "./role";

const SIDES = [
  { id: "players", tab: "Players & Parents", title: "Your coach doesn't need Hudl. Start tonight.",
    steps: [["Upload your film", "Hudl exports, phone video or a live recording."], ["Tap your plays", "Each tap cuts a 16:9 coach reel and a 9:16 social cut."], ["Publish and send", "Share your page and email matched programs in under 75 words."]],
    punch: "Hudl starts with a team subscription. Tapd starts with you, for __$9__.", cta: "Build My First Reel Now", href: "/athlete?new" },
  { id: "teams", tab: "Coaches & Teams", title: "Less than half the price of Hudl. Zero sales calls.",
    steps: [["Upload or record live", "Hudl exports, camcorder files and phone video."], ["Tag with keys 1–9", "Pick the jersey. Hit the key. Keep watching."], ["Every player gets a reel", "Cut from the same tags, across the whole roster."]],
    punch: "Full-program film room, __$699 a year__. Hudl runs $1,500–$4,000.", cta: "Open Coach Film Room", href: "/dashboard?role=coach" },
];

/** Two versions of How It Works. Both are in the page, so search engines and screen readers get each one. */
export function Audience() {
  const { role, pick: setRole } = useRole(), on = role === "coach" ? 1 : 0;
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
          <h2 className="display mt-9 max-w-4xl md:mt-12 text-4xl sm:text-5xl">{s.title}</h2>
          <ol className="mt-7 grid gap-3 md:mt-12 md:gap-4 lg:grid-cols-3 lg:gap-5">{s.steps.map(([title, text], n) => <li key={title} className="grid grid-cols-[2.75rem_1fr] rounded-lg border border-white/10 bg-panel p-5 sm:block sm:p-8">
            <span className="num text-4xl leading-none text-accent-hi">0{n + 1}</span>
            <div><h3 className="text-xl leading-snug font-semibold text-balance sm:mt-5">{title}</h3>
              <p className="mt-1.5 leading-relaxed text-dim sm:mt-2">{text}</p></div></li>)}</ol>
          <div className="mt-8 flex flex-col md:mt-10 items-start justify-between gap-6 lg:flex-row lg:items-center">
            <p className="max-w-3xl text-xl leading-snug font-semibold text-balance"><Punch>{s.punch}</Punch></p>
            <Link href={s.href} className="btn btn-go btn-lg w-full sm:w-auto">{s.cta}</Link></div>
        </div>)}
      </div>
    </section>
  );
}
