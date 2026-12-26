"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";
import { Punch } from "./punch";
import { ROLES, Segmented, useRole } from "./role";

export function Pricing() {
  const [applied, setApplied] = useState<{ code: string; owner: string } | null>(null);
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly"), yearly = billing === "yearly";
  const { role, pick } = useRole();
  const { busy, error, go } = useSubmit();
  const promo = <form className="mb-4" onSubmit={(e) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code"));
    setApplied(null);
    go(async () => setApplied(await api("/api/promo", "POST", { code })));
  }}>
    <label className="label" htmlFor="promo">$7 with a player promo code</label>
    <div className="flex gap-2"><input id="promo" name="code" required maxLength={20} autoComplete="off" autoCapitalize="characters" className="field uppercase placeholder:normal-case" placeholder="Code" />
      <button className="btn" disabled={busy}>Apply</button></div>
    <div className="mt-2 min-h-5" role="status"><Err>{error}</Err>{applied && <p className="text-sm">{applied.code} from {applied.owner} takes $2 off.</p>}</div>
  </form>;
  const player = role === "player";
  return (
    <section id="pricing" className="bg-ink"><div className="wrap py-14 md:py-24 lg:py-28"><div className="mx-auto max-w-4xl">
      <h2 className="display text-4xl sm:text-5xl">Pricing</h2>
      <p className="mt-5 text-xl text-dim"><Punch>{player ? "Recruiting agencies can charge **$2,000+**. Editors can charge **$150 a game**." : "Hudl's high school plans run **$1,500–$4,000 a year**."}</Punch></p>
      <div className="mt-7 flex flex-wrap items-center gap-3 md:mt-10">
        <Segmented label="Plans for" options={ROLES} value={role} onPick={pick} className="w-full sm:w-auto" />
        <Segmented label="Billing" options={[["monthly", "Monthly"], ["yearly", "Yearly"]]} value={billing} onPick={setBilling} />
        <p className="rounded-md border border-accent-hi/50 bg-accent/15 px-3 py-2 text-sm leading-none font-semibold">Save up to {player ? "48%" : "25%"}</p>
      </div>
      {/* Both sets stay in the page, so a promo code isn't lost when someone looks at the other one. */}
      <div hidden={!player} className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Plan name="First-Game Pass" price={applied ? "$7" : "$9"} was={applied ? "$9" : undefined} unit="one time" href={`/athlete?new${applied ? `&code=${applied.code}` : ""}`} cta={`Start First Game — ${applied ? "$7" : "$9"}`}
          items={["One game, tagged and cut", "16:9 coach reel + 9:16 social cut", "Live recruiting page"]}>{promo}</Plan>
        <Plan top name="Athlete All-Season" price={yearly ? "$9.92" : "$19"} unit="/mo" alt={yearly ? "billed $119/yr · Save 48%" : "or $119/yr billed yearly"} href="/athlete?new" cta="Start All-Season"
          items={["Unlimited games and reels", "College fit scoring", "Coach email drafts under 75 words", "See when coaches view your recruiting page"]} />
      </div>
      <div hidden={player} className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Plan name="Single Team / AAU" price={yearly ? "$29" : "$39"} unit="/mo" alt={yearly ? "billed $349/yr · Save 25%" : "or $349/yr billed yearly"} href="/dashboard?role=coach" cta="Start Single Team"
          items={["1 roster, up to 15 players", "Full film room with 1–9 hotkey tagging", "Breakdowns by jersey", "Smart Roster Import", "Reels for every player"]} />
        <Plan top name="Full Program / High School" price={yearly ? "$58.25" : "$69"} unit="/mo" alt={yearly ? "billed $699/yr · Less than half of Hudl" : "or $699/yr billed yearly"} href="/dashboard?role=coach" cta="Switch Your Program"
          items={["Varsity, JV and Freshman rosters", "Unlimited assistant coaches", "Live sideline recording", "Recruiting pages for every player"]} />
      </div>
      <p className="mt-8 text-lg"><b>First-reel guarantee.</b> <span className="text-dim">If your first reel isn&apos;t worth sending to a coach, get a full refund in one click.</span></p>
      <p className="mt-2 text-lg text-dim">Free during the preview. No card needed.</p>
    </div></div></section>
  );
}

function Plan({ name, price, was, unit, alt, items, href, cta, top, children }: { name: string; price: string; was?: string; unit: string; alt?: string; items: string[]; href: string; cta: string; top?: boolean; children?: React.ReactNode }) {
  return (
    <article className={`relative flex flex-col rounded-lg p-6 sm:p-9 ${top ? "bg-accent" : "bg-panel"}`}>
      <h3 className="font-display text-3xl leading-none font-bold">{name}</h3>
      {top && <span className="absolute top-0 right-7 -translate-y-1/2 rounded-md bg-white px-3 py-1.5 text-sm leading-none font-semibold text-ink sm:right-9">Most Popular</span>}
      <p className="mt-6 flex items-baseline sm:mt-8 gap-2.5"><span className="num text-7xl leading-[0.8] font-extrabold lg:text-8xl">{price}</span>{was && <s className="num text-3xl text-dim">{was}</s>}<span className={top ? "text-white" : "text-dim"}>{unit}</span></p>
      <p className={`mt-4 min-h-6 ${top ? "text-white" : "text-dim"}`}>{alt}</p>
      <ul className="my-6 grid sm:my-8 gap-3 text-lg">{items.map((i) => <li key={i} className="flex gap-3"><span className={`mt-3 h-1 w-4 shrink-0 ${top ? "bg-white" : "bg-accent-hi"}`} />{i}</li>)}</ul>
      {children}
      <Link href={href} className={`btn btn-lg mt-auto px-3 ${top ? "border-white bg-white text-ink hover:border-white hover:bg-white/90" : ""}`}>{cta}</Link>
    </article>
  );
}
