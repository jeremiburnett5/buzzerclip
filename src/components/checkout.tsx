"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { authUrl, PLANS, type Interval, type PaidPlan, type Role } from "@/lib/plans";
import { useAccount } from "./account-ui";
import { Err, useSubmit } from "./forms";

/** Sends someone to Stripe, or to make an account first. */
export function useCheckout() {
  const { user } = useAccount();
  const [busy, setBusy] = useState<PaidPlan | null>(null);
  const [problem, setProblem] = useState<{ text: string; setup: boolean } | null>(null);
  const start = async (plan: PaidPlan, interval: Interval, o: { code?: string; next?: string } = {}) => {
    if (!user) return location.assign(authUrl("signup", { role: PLANS[plan].role, plan, interval: PLANS[plan].once ? undefined : interval, code: o.code, next: o.next }));
    setBusy(plan); setProblem(null);
    try { location.assign((await api<{ url: string }>("/api/billing/checkout", "POST", { plan, interval, promoCode: o.code, next: o.next })).url); }
    catch (e) { setProblem({ text: (e as Error).message, setup: e instanceof ApiError && e.code === "setup" }); setBusy(null); }
  };
  return { busy, problem, start };
}

export function Problem({ problem }: { problem: { text: string; setup: boolean } | null }) {
  if (!problem) return null;
  return problem.setup ? <SetupNotice text={problem.text} /> : <Err>{problem.text}</Err>;
}
export const SetupNotice = ({ text }: { text: string }) => <div role="alert" className="rounded-lg border border-accent-hi/50 bg-accent/10 px-4 py-3"><p className="font-semibold">Stripe setup needed</p><p className="mt-0.5 text-sm text-chalk/80">{text} You haven&apos;t been charged.</p></div>;

export type Applied = { code: string; owner: string } | null;
/** Checks an ambassador's code and hands it back once it's good. */
export function PromoField({ applied, onApply, id, first = "" }: { applied: Applied; onApply: (a: Applied) => void; id: string; first?: string }) {
  const { busy, error, go } = useSubmit();
  const [code, setCode] = useState(first);
  // Not a form: it can sit inside other windows, and Enter works the same.
  const apply = () => { if (code.trim()) { onApply(null); go(async () => onApply(await api("/api/promo", "POST", { code }))); } };
  return <div className="mb-4">
    <label className="label" htmlFor={id}>$7 with a player promo code</label>
    <div className="flex gap-2"><input id={id} maxLength={20} autoComplete="off" autoCapitalize="characters" className="field uppercase placeholder:normal-case" placeholder="Code" value={code}
      onChange={(e) => { setCode(e.target.value); if (applied) onApply(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} />
      <button type="button" className="btn" disabled={busy} onClick={apply}>Apply</button></div>
    <div className="mt-2 min-h-5" role="status"><Err>{error}</Err>{applied && <p className="text-sm">{applied.code} from {applied.owner} takes $2 off.</p>}</div>
  </div>;
}

const WHAT: Record<PaidPlan, string[]> = {
  first_game: ["Both reels from one full game", "Live recruiting page", "Coach emails not included"],
  athlete: ["Unlimited games and reels", "Verified coach emails and drafts", "Live recruiting page"],
  team: ["1 roster, up to 15 players", "Unlimited reels for every player", "Verified coach emails and drafts"],
  program: ["Varsity, JV and Freshman rosters", "Unlimited reels for every player", "Verified coach emails and drafts"],
};

/** The two plans for a role, each one click from Stripe. In the upgrade window and on the billing page. */
export function PlanChoices({ role, next }: { role: Role; next?: string }) {
  const { user } = useAccount();
  const [applied, setApplied] = useState<Applied>(null);
  const { busy, problem, start } = useCheckout();
  const go = (plan: PaidPlan, interval: Interval) => start(plan, interval, { code: plan === "first_game" ? applied?.code : undefined, next: next ?? location.pathname + location.search });
  const card = (plan: PaidPlan, top: boolean, price: string, unit: string, alt: string, month: string | null, extra?: React.ReactNode) => (
    <article className={`flex flex-col rounded-lg p-5 sm:p-6 ${top ? "bg-accent" : "bg-panel"}`}>
      <h3 className="text-lg leading-tight font-semibold tracking-[-0.02em]">{PLANS[plan].name}</h3>
      <p className="mt-4 flex items-baseline gap-2"><span className="poster text-6xl leading-[0.85] tabular-nums">{price}</span><span className={top ? "text-white" : "text-dim"}>{unit}</span></p>
      <p className={`mt-2.5 min-h-6 text-sm ${top ? "text-white" : "text-dim"}`}>{alt}</p>
      <ul className={`bullets my-5 gap-1.5! ${top ? "marker:text-white" : ""}`}>{WHAT[plan].map((x) => <li key={x}>{x}</li>)}</ul>
      {extra}
      <div className="mt-auto grid gap-1"><button type="button" disabled={!!busy} onClick={() => go(plan, "year")} className={`btn ${top ? "border-white bg-white text-ink hover:border-white hover:bg-white/90" : role === "coach" ? "" : "btn-go"}`}>{busy === plan ? "Opening checkout" : plan === "first_game" ? `Get First-Game Pass — ${price}` : `Get ${plan === "athlete" ? "All-Season" : plan === "team" ? "Single Team" : "Full Program"}`}</button>
        {month && <button type="button" disabled={!!busy} onClick={() => go(plan, "month")} className={`min-h-9 cursor-pointer text-sm underline underline-offset-2 ${top ? "text-white" : "text-dim hover:text-chalk"}`}>Or pay {month} monthly</button>}</div>
    </article>);
  return <div className="grid gap-4">
    <Problem problem={problem} />
    <div className="grid gap-4 sm:grid-cols-2">
      {role === "coach" ? <>{card("team", false, "$349", "/yr", "$29 a month, billed yearly", "$39")}{card("program", true, "$699", "/yr", "Less than half of Hudl", "$69")}</>
        : <>{card("first_game", false, applied ? "$7" : "$9", "one time", "One game", null, <PromoField id="upgrade-promo" applied={applied} onApply={setApplied} first={user?.code} />)}
          {card("athlete", true, "$9.92", "/mo", "Billed $119/yr · Save 48%", "$19")}</>}
    </div>
    <p className="text-sm text-dim">Payment is handled by Stripe. Cancel any time from Billing.</p>
  </div>;
}
