"use client";
import { useState } from "react";
import { Punch } from "./punch";
import { Segmented } from "./role";

const RIVALS = ["Hudl", "Recruiting agencies", "Freelance editors"];
const TABS = [["0", "vs. Hudl"], ["1", "vs. Agencies"], ["2", "vs. Editors"]] as const;
// Each row is a label, Tapd, then the rivals in order.
// Hudl's column is from hudl.com/pricing/high-school/hudl and hudl.com/athletes, read December 25, 2026. Check it again before changing the date below.
const ROWS = [
  ["Price", "__$9/game__ · $119/yr · $349–$699/yr team", "$1,500–$4,000/yr per program", "Often $2,000+", "Often $150+/game"],
  ["Turnaround", "__Minutes__", "Standard or express, for stat breakdowns", "Varies by service", "Often 3–7 days"],
  ["No team required?", "__Yes__ — upload tonight", "No — coach must buy & add you", "Yes", "Yes"],
  ["16:9 + 9:16 reels", "__Both__ built from the same taps", "Highlight tools, using your team's film", "Often costs extra", "Depends on the editor"],
  ["College matches + emails", "__Included__ (under-75-word drafts)", "College search & contact tools", "Varies by service", "Not usually included"],
];

// Drawn as a shadow, because a border here would cut notches in the purple outline.
const LINE = "shadow-[inset_0_1px_rgba(0,0,0,0.1)]";

const Win = ({ children }: { children: string }) => (
  <span className="flex gap-2.5"><span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent text-white">
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2"><path d="m2.5 6.5 2.3 2.3 4.7-5" /></svg></span>
    <span className="min-w-0"><Punch light>{children}</Punch></span></span>
);

/** The full table from md up. Phones get one rival at a time, so nothing scrolls sideways. */
export function Compare() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("0"), rival = Number(tab);
  const last = ROWS.length - 1;
  return (
    <section id="compare" aria-labelledby="compare-title" className="bg-[#F4F4F5] text-[#09090B]">
      <div className="wrap py-14 md:py-24 lg:py-28">
        <p className="text-sm font-semibold tracking-widest text-accent uppercase">Tapd vs. the old way</p>
        <h2 id="compare-title" className="display mt-4 text-4xl sm:text-5xl">Stop overpaying to wait.</h2>

        <div className="mt-7 md:hidden">
          <div className="rounded-lg bg-ink"><Segmented label="Compare Tapd with" options={TABS} value={tab} onPick={setTab} className="[&_button]:px-1" /></div>
          <table aria-label={`Tapd compared with ${RIVALS[rival]}`} className="mt-4 w-full table-fixed border-separate border-spacing-0 text-left">
            <thead><tr><th scope="col" className="rounded-t-lg bg-accent px-3.5 py-3.5 font-display text-2xl leading-none font-bold text-white">Tapd</th>
              <th scope="col" className="px-3.5 py-3.5 align-bottom font-display text-2xl leading-none font-bold">{RIVALS[rival]}</th></tr></thead>
            <tbody>{ROWS.map(([name, us, ...them], r) => <tr key={name} className="align-top text-[0.9375rem] leading-snug">
              <td className={`border-x-2 border-accent bg-white px-3.5 py-3.5 font-semibold ${r ? LINE : ""} ${r === last ? "rounded-b-lg border-b-2" : ""}`}>
                <span className="mb-1.5 block text-xs font-semibold text-[#52525B]">{name}</span><Win>{us}</Win></td>
              <td className={`px-3.5 py-3.5 text-[#52525B] ${r ? LINE : ""}`}><span className="mb-1.5 block text-xs font-semibold">{name}</span>{them[rival]}</td></tr>)}</tbody>
          </table>
        </div>

        <table aria-labelledby="compare-title" className="mt-12 hidden w-full table-fixed border-separate border-spacing-0 text-left md:table">
          <colgroup><col className="w-28 lg:w-48" /><col className="w-48 lg:w-[17rem]" /><col /><col /><col /></colgroup>
          <thead><tr><td />{["Tapd", ...RIVALS].map((c, i) => <th key={c} scope="col" className={`px-3 py-5 align-bottom font-display text-2xl leading-none font-bold lg:px-5 ${i ? "" : "rounded-t-lg border-x-2 border-t-2 border-accent bg-accent text-white"}`}>{c}</th>)}</tr></thead>
          <tbody>{ROWS.map(([name, ...cells], r) => <tr key={name} className="text-sm lg:text-base">
            <th scope="row" className={`${LINE} py-5 pr-4 font-semibold`}>{name}</th>
            {cells.map((c, i) => <td key={i} className={`${LINE} px-3 py-5 lg:px-5 ${i ? "text-[#52525B]" : `border-x-2 border-x-accent bg-white font-semibold ${r === last ? "rounded-b-lg border-b-2 border-b-accent" : ""}`}`}>{i ? c : <Win>{c}</Win>}</td>)}</tr>)}</tbody>
        </table>
        <p className="mt-6 max-w-4xl text-sm leading-relaxed text-[#52525B]">Hudl details are from its high school plans on hudl.com, checked December 25, 2026. Those plans cover a program and include stat breakdowns by analysts, which Tapd doesn&apos;t offer. Agency and editor details are typical examples, and prices vary.</p>
      </div>
    </section>
  );
}
