"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

export function Pricing() {
  const [applied, setApplied] = useState<{ code: string; owner: string } | null>(null);
  const { busy, error, go } = useSubmit();
  return (
    <section id="pricing" className="border-t border-line py-20 sm:py-28">
      <h2 className="font-display text-5xl leading-none font-bold sm:text-6xl">Pricing</h2>
      <p className="mt-5 max-w-2xl text-lg text-dim">Recruiting agencies charge $2,000+. Editors charge $150/game. Hudl charges $1,500–$4,000/year.</p>
      <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Plan name="First-Game Pass" price={applied ? "$7" : "$9"} was={applied ? "$9" : undefined} unit="one time" href={`/athlete?new${applied ? `&code=${applied.code}` : ""}`} cta="Cut my first reel"
          items={["One game, tagged and cut", "Coach reel and social reel", "Your own recruiting page"]}>
          <form className="mb-4" onSubmit={(e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("code"));
            setApplied(null);
            go(async () => setApplied(await api("/api/promo", "POST", { code })));
          }}>
            <label className="label" htmlFor="promo">$7 with a player promo code</label>
            <div className="flex gap-2"><input id="promo" name="code" required maxLength={20} autoComplete="off" autoCapitalize="characters" className="field uppercase placeholder:normal-case" placeholder="Code" />
              <button className="btn" disabled={busy}>Apply</button></div>
            <div className="mt-2 min-h-5" role="status"><Err>{error}</Err>{applied && <p className="text-sm">{applied.code} from {applied.owner} takes $2 off.</p>}</div>
          </form>
        </Plan>
        <Plan top name="Athlete All-Season" price="$29" unit="a month" alt={<>or <b className="text-chalk">$149/yr</b>, which is $12.40/mo, billed yearly</>} href="/athlete?new" cta="Start my season"
          items={["Every game, all season", "Unlimited coach and social reels", "College matches and email tracker", "See when coaches open your page"]} />
        <Plan name="Coach / Team" price="$79" unit="a month" alt={<>or <b className="text-chalk">$799/yr</b></>} href="/dashboard" cta="Open the film room"
          items={["Full roster and film room", "Live sideline recording", "Reels for every player", "Coach breakdown by jersey"]} />
      </div>
      <p className="mt-8 max-w-2xl text-lg"><b>First-reel guarantee.</b> <span className="text-dim">If your first reel isn&apos;t worth sending to a coach, get a full refund in one click.</span></p>
      <p className="mt-3 text-sm text-dim">Preview version: checkout isn&apos;t connected yet, so nothing is charged.</p>
    </section>
  );
}

function Plan({ name, price, was, unit, alt, items, href, cta, top, children }: { name: string; price: string; was?: string; unit: string; alt?: React.ReactNode; items: string[]; href: string; cta: string; top?: boolean; children?: React.ReactNode }) {
  return (
    <article className={`flex flex-col rounded-md border p-6 sm:p-8 ${top ? "border-accent bg-raise" : "border-line bg-panel"}`}>
      <div className="flex min-h-7 items-center justify-between gap-3"><h3 className="h2">{name}</h3>
        {top && <span className="rounded bg-accent px-2 py-1 text-sm leading-none font-semibold">Most Popular</span>}</div>
      <p className="mt-6 flex items-baseline gap-2"><span className="num text-6xl leading-none">{price}</span>{was && <s className="num text-2xl text-dim">{was}</s>}<span className="text-dim">{unit}</span></p>
      <p className="mt-2 min-h-6 text-dim">{alt}</p>
      <ul className="my-6 grid gap-2.5">{items.map((i) => <li key={i} className="border-t border-line pt-2.5">{i}</li>)}</ul>
      {children}
      <Link href={href} className={`btn mt-auto ${top ? "btn-go" : ""}`}>{cta}</Link>
    </article>
  );
}
