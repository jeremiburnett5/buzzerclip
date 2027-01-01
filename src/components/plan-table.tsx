const PLANS = [["Free", "$0"], ["First-Game Pass", "$9 once"], ["All-Season", "$119/year"], ["Single Team / AAU", "$349/year"], ["Full Program", "$699/year"]] as const;
const ROWS = [
  ["Games", "1 full game", "1 full game", "Unlimited*", "Unlimited*", "Unlimited*"],
  ["Finished reels", "Not included", "Coach reel and vertical reel from that game", "Unlimited, for 1 athlete", "Unlimited, for up to 15 players", "Unlimited, for every team in your program"],
  ["Recruiting page", "Private look, only you can see it", "Live page to share", "Live page to share", "Live page for each player", "Live page for each player"],
  ["College matches", "See your matches", "See your matches", "See your matches", "Matches for each player", "Matches for each player"],
  ["Coach outreach", "Not included", "Not included", "Verified coach emails and drafts", "Verified coach emails and drafts", "Verified coach emails and drafts"],
  ["Opponent scouting", "1 game, on a coach account", "Not included", "Not included", "Every opponent you upload", "Every opponent you upload"],
] as const;

/** Every plan side by side. Phones get one plan at a time, so nothing scrolls sideways. */
export function PlanTable() {
  return (
    <section id="plans" aria-labelledby="plans-title" className="tone-light"><div className="wrap py-12 md:py-20">
      <h2 id="plans-title" className="poster text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.88] uppercase">Every plan, side by side.</h2>
      <table className="mt-10 hidden w-full table-fixed text-left lg:table">
        <thead><tr className="border-b-2 border-[#161310]"><td className="w-40" />{PLANS.map(([name, price]) => <th key={name} scope="col" className="px-4 pb-4 align-bottom"><span className="poster block text-2xl leading-none uppercase">{name}</span><span className="mt-1 block font-semibold text-[#c2410c]">{price}</span></th>)}</tr></thead>
        <tbody>{ROWS.map(([what, ...cells]) => <tr key={what} className="border-b border-[#161310]/15 align-top"><th scope="row" className="py-4 pr-3 font-semibold">{what}</th>{cells.map((c, i) => <td key={i} className={`px-4 py-4 leading-snug ${c === "Not included" ? "text-[#6b6259]" : ""}`}>{c}</td>)}</tr>)}</tbody>
      </table>
      <div className="mt-6 grid gap-2 lg:hidden">{PLANS.map(([name, price], i) => <details key={name} open={i === 2} className="bg-[#fffdf8] p-4">
        <summary className="min-h-11 cursor-pointer list-none items-center!"><span><span className="poster block text-2xl leading-none uppercase">{name}</span><span className="mt-1 block font-semibold text-[#c2410c]">{price}</span></span></summary>
        <dl className="mt-3 divide-y divide-[#161310]/15 border-t border-[#161310]/15">{ROWS.map(([what, ...cells]) => <div key={what} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2.5"><dt className="font-semibold">{what}</dt><dd className="text-[#3d3832]">{cells[i]}</dd></div>)}</dl></details>)}</div>
      <p className="mt-5 text-sm text-[#4e463e]">*Unlimited games, subject to <a href="/terms#fair-use" className="font-semibold underline underline-offset-4">fair use</a>.</p>
    </div></section>
  );
}
