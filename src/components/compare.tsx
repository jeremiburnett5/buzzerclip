const COLUMNS = ["Tapd", "Hudl", "Recruiting agencies", "Freelance editors"];
// Hudl's column is from hudl.com/pricing/high-school/hudl and hudl.com/athletes, read December 25, 2026. Check it again before changing the date below.
const ROWS = [
  ["Price", "$9/game · $119/yr · $349–$699/yr team", "$1,500–$4,000/yr per program", "Often $2,000+", "Often $150+/game"],
  ["Turnaround", "Minutes", "Standard or express, for stat breakdowns", "Varies by service", "Often 3–7 days"],
  ["No team required?", "Yes — upload tonight", "No — coach must buy & add you", "Yes", "Yes"],
  ["16:9 + 9:16 reels", "Both built from the same taps", "Highlight tools, using your team's film", "Often costs extra", "Depends on the editor"],
  ["College matches + emails", "Included (under-75-word drafts)", "College search & contact tools", "Varies by service", "Not usually included"],
];

export function Compare() {
  return (
    <section id="compare" aria-labelledby="compare-title" className="bg-[#F4F4F5] text-[#09090B]">
      <div className="wrap py-24 lg:py-32">
        <p className="text-sm font-semibold tracking-widest text-accent uppercase">Tapd vs. the old way</p>
        <h2 id="compare-title" className="display mt-4 text-4xl sm:text-5xl">Stop overpaying to wait.</h2>
        <p className="mt-6 text-[#52525B] lg:hidden">Swipe the table to see every column.</p>
        <div tabIndex={0} role="region" aria-labelledby="compare-title" className="mt-6 overflow-x-auto pb-3 lg:mt-12">
          <table className="w-full min-w-[60rem] table-fixed border-separate border-spacing-0 text-left">
            <colgroup><col className="w-36 lg:w-48" /><col className="w-[17rem]" /><col /><col /><col /></colgroup>
            <thead><tr><td className="sticky left-0 z-10 bg-[#F4F4F5]" />{COLUMNS.map((c, i) => <th key={c} scope="col" className={`px-5 py-5 align-bottom font-display text-2xl leading-none font-bold ${i ? "" : "rounded-t-lg border-x-2 border-t-2 border-accent bg-accent text-white"}`}>{c}</th>)}</tr></thead>
            <tbody>{ROWS.map(([name, ...cells], r) => <tr key={name}>
              <th scope="row" className="sticky left-0 z-10 border-t border-black/10 bg-[#F4F4F5] py-5 pr-4 text-sm font-semibold sm:text-base">{name}</th>
              {cells.map((c, i) => <td key={i} className={`border-t border-black/10 px-5 py-5 ${i ? "text-[#52525B]" : `border-x-2 border-x-accent bg-white font-semibold ${r === ROWS.length - 1 ? "rounded-b-lg border-b-2 border-b-accent" : ""}`}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="mt-6 max-w-4xl text-sm leading-relaxed text-[#52525B]">Hudl details are from its high school plans on hudl.com, checked December 25, 2026. Those plans cover a program and include stat breakdowns by analysts, which Tapd doesn&apos;t offer. Agency and editor details are typical examples, and prices vary.</p>
      </div>
    </section>
  );
}
