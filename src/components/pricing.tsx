"use client";
import { useState } from "react";
import type { Interval, PaidPlan } from "@/lib/plans";
import { Problem, PromoField, useCheckout, type Applied } from "./checkout";
import { Punch } from "./punch";
import { ROLES, Segmented, useRole } from "./role";

export function Pricing({ page }: { page?: boolean }) {
  const [applied, setApplied] = useState<Applied>(null);
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly"), yearly = billing === "yearly";
  const { role, pick } = useRole();
  const { busy, problem, start } = useCheckout();
  const every: Interval = yearly ? "year" : "month";
  const buy = (plan: PaidPlan) => ({ busy: busy === plan, onBuy: () => start(plan, every, { code: player ? applied?.code : undefined }) });
  const player = role === "player";
  return (
    <section id="pricing" className="bg-[#0a0a0a]"><div className="wrap py-10 md:py-20 lg:py-24"><div className="mx-auto max-w-5xl">
      {page
        ? <h1 className="poster max-w-4xl text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.88] uppercase">{player ? "Costs less than a pair of game shoes. Built to get you seen." : "Scout every opponent. Show off every player on your roster."}</h1>
        : <h2 className="poster max-w-4xl text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.88] uppercase">{player ? "Costs less than a pair of game shoes. Built to get you seen." : "Scout every opponent. Show off every player on your roster."}</h2>}
      <p className="mt-5 text-xl text-dim"><Punch>{player ? "Recruiting agencies can charge **$2,000+** and editors can charge **$150 a game**. You shouldn't need that kind of money to be seen. Start for __$9__, or __$7__ with a player code." : "Hudl's high school plans run **$1,500–$4,000/yr**. Walk into every game with a plan, and get reels for every player on your roster, for __$699/yr__."}</Punch></p>
      <div className="mt-7 flex flex-wrap items-center gap-3 md:mt-10">
        <Segmented label="Plans for" options={ROLES} value={role} onPick={pick} className="w-full sm:w-auto" />
        <Segmented label="Billing" options={[["monthly", "Monthly"], ["yearly", "Yearly"]]} value={billing} onPick={setBilling} />
        <p className="border border-[#ff4d1a] px-3 py-2 text-sm leading-none font-semibold text-[#ff4d1a]">Save up to {player ? "48%" : "25%"}</p>
      </div>
      {/* Both sets stay in the page, so a promo code isn't lost when someone looks at the other one. */}
      <div hidden={!player} className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Plan name="First-Game Pass" price={applied ? "$7" : "$9"} was={applied ? "$9" : undefined} unit="one time" {...buy("first_game")} cta={`Get My First Reel, ${applied ? "$7" : "$9"}`}
          items={["Highlight reels from one full game", "Coach reel and vertical reel, with name and music", "Live recruiting page"]}><PromoField id="promo" applied={applied} onApply={setApplied} /></Plan>
        <Plan top name="Athlete All-Season" price={yearly ? "$9.92" : "$19"} unit="/mo" alt={yearly ? "billed $119/yr · Save 48%" : "or $119/yr billed yearly"} {...buy("athlete")} cta={`Unlock All-Season (${yearly ? "$9.92" : "$19"}/mo)`}
          items={["Reel exports all season, no per-game fee", "College matches at every level, D1 to junior college", "Coach email drafts that lead with your film", "See when your recruiting page is viewed"]} />
      </div>
      <div hidden={player} className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Plan name="Single Team / AAU" price={yearly ? "$29" : "$39"} unit="/mo" alt={yearly ? "billed $349/yr · Save 25%" : "or $349/yr billed yearly"} {...buy("team")} cta="Start Single Team"
          items={["1 roster, up to 15 players", "Opponent scouting albums", "Your own film sorted by jersey", "Roster import from a photo, file or paste", "Highlight reels for every player"]} />
        <Plan top name="Full Program / High School" price={yearly ? "$58.25" : "$69"} unit="/mo" alt={yearly ? "billed $699/yr · Less than half of Hudl" : "or $699/yr billed yearly"} {...buy("program")} cta="Switch Full Program"
          items={["Varsity, JV and Freshman rosters", "Opponent scouting albums", "Unlimited assistant coaches", "Live sideline recording", "Reels and recruiting pages for every player"]} />
      </div>
      <div className="mt-6 empty:hidden"><Problem problem={problem} /></div>
      {player && <p className="mt-8 text-lg"><b>First-reel guarantee.</b> <span className="text-dim">If your first reel isn&apos;t worth sending to a coach, request a full refund from your Billing page within 7 days.</span></p>}
      <p className={`${player ? "mt-2" : "mt-8"} text-lg text-dim`}>Your first game is free to upload. No card needed until you export.</p>
      <p className="mt-2 text-dim">Automatic clipping is live for basketball and works best when the score is visible in the video. Each plan includes unlimited games, subject to the <a href="/terms#fair-use" className="font-semibold underline underline-offset-4">fair-use policy</a>. Athlete highlights are ready within an hour. Coach film is cut in minutes. Prices are not final.</p>
    </div></div></section>
  );
}

function Plan({ name, price, was, unit, alt, items, busy, onBuy, cta, top, children }: { name: string; price: string; was?: string; unit: string; alt?: string; items: string[]; busy: boolean; onBuy: () => void; cta: string; top?: boolean; children?: React.ReactNode }) {
  return (
    <article className={`relative flex flex-col p-6 sm:p-9 ${top ? "bg-[#ff4d1a] text-[#0a0a0a]" : "bg-[#1a1a1a]"}`}>
      <h3 className="poster text-3xl leading-none uppercase">{name}</h3>
      {top && <span className="absolute top-0 right-7 -translate-y-1/2 bg-[#0a0a0a] px-3 py-1.5 text-sm leading-none font-semibold text-[#f6f1ea] sm:right-9">Best Value</span>}
      <p className="mt-6 flex items-baseline sm:mt-8 gap-2.5"><span className="poster text-7xl leading-[0.8] tabular-nums lg:text-8xl">{price}</span>{was && <s className="poster text-3xl opacity-70">{was}</s>}<span className={top ? "text-[#0a0a0a]" : "text-dim"}>{unit}</span></p>
      <p className={`mt-4 min-h-6 ${top ? "text-[#0a0a0a]" : "text-dim"}`}>{alt}</p>
      <ul className={`bullets my-6 text-lg sm:my-8 ${top ? "marker:text-[#0a0a0a]" : ""}`}>{items.map((i) => <li key={i}>{i}</li>)}</ul>
      {children}
      <button type="button" disabled={busy} onClick={onBuy} className={`btn btn-lg mt-auto px-3 ${top ? "border-[#0a0a0a] bg-[#0a0a0a] text-[#f6f1ea] hover:border-[#0a0a0a] hover:bg-[#1a1a1a]" : "btn-go"}`}>{busy ? "Opening checkout" : cta}</button>
    </article>
  );
}
