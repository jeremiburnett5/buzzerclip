"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

export function Pricing() {
  const [applied, setApplied] = useState<{ code: string; owner: string } | null>(null);
  const { busy, error, go } = useSubmit();
  return (
    <section id="pricing" className="bg-ink"><div className="wrap py-24 lg:py-32">
      <h2 className="display text-4xl sm:text-5xl">Pricing</h2>
      <p className="mt-6 max-w-2xl text-xl text-dim">Recruiting agencies can charge $2,000+. Editors can charge $150 a game. Hudl&apos;s high school plans run $1,500–$4,000/year.</p>
      <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Plan name="First-Game Pass" price={applied ? "$7" : "$9"} was={applied ? "$9" : undefined} unit="one time" href={`/athlete?new${applied ? `&code=${applied.code}` : ""}`} cta={`Claim My ${applied ? "$7" : "$9"} Game Pass`}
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
        <Plan top name="Athlete All-Season" price="$29" unit="a month" alt={<>or <b className="text-chalk">$149/yr</b>, which is $12.40/mo, billed yearly</>} href="/athlete?new" cta="Lock In My Season"
          items={["Every game, all season", "Unlimited coach and social reels", "College matches and email tracker", "See when coaches view your recruiting page"]} />
        <Plan name="Coach / Team" price="$79" unit="a month" alt={<>or <b className="text-chalk">$799/yr</b></>} href="/dashboard" cta="Switch My Team — $799/yr"
          items={["Full roster and film room", "Live sideline recording", "Reels for every player", "Coach breakdown by jersey"]} />
      </div>
      <p className="mt-8 max-w-2xl text-lg"><b>First-reel guarantee.</b> <span className="text-dim">If your first reel isn&apos;t worth sending to a coach, get a full refund in one click.</span></p>
      <p className="mt-2 text-lg text-dim">Free during the preview. No card needed.</p>
    </div></section>
  );
}

function Plan({ name, price, was, unit, alt, items, href, cta, top, children }: { name: string; price: string; was?: string; unit: string; alt?: React.ReactNode; items: string[]; href: string; cta: string; top?: boolean; children?: React.ReactNode }) {
  return (
    <article className={`flex flex-col rounded-lg p-7 sm:p-9 ${top ? "bg-accent" : "bg-panel"}`}>
      <div className="flex min-h-8 items-center justify-between gap-3"><h3 className="font-display text-3xl leading-none font-bold">{name}</h3>
        {top && <span className="rounded-md bg-white px-3 py-1.5 text-sm leading-none font-semibold text-ink">Most Popular</span>}</div>
      <p className="mt-8 flex items-baseline gap-2.5"><span className="num text-8xl leading-[0.8] font-extrabold">{price}</span>{was && <s className="num text-3xl text-dim">{was}</s>}<span className={top ? "text-white" : "text-dim"}>{unit}</span></p>
      <p className={`mt-4 min-h-6 ${top ? "text-white" : "text-dim"}`}>{alt}</p>
      <ul className="my-8 grid gap-3 text-lg">{items.map((i) => <li key={i} className="flex gap-3"><span className={`mt-3 h-1 w-4 shrink-0 ${top ? "bg-white" : "bg-accent-hi"}`} />{i}</li>)}</ul>
      {children}
      <Link href={href} className={`btn btn-lg mt-auto px-4 ${top ? "border-white bg-white text-ink hover:border-white hover:bg-white/90" : ""}`}>{cta}</Link>
    </article>
  );
}
