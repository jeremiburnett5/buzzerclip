import Link from "next/link";
import { redirect } from "next/navigation";
import { ManageBilling, RefundButton } from "@/components/billing";
import { PlanChoices, SetupNotice } from "@/components/checkout";
import { currentUser } from "@/lib/auth";
import { fulfil, refresh, refundable, SETUP, stripe } from "@/lib/billing";
import { one } from "@/lib/db";
import { demo } from "@/lib/env";
import { planName, safeNext, unlimited } from "@/lib/plans";
import type { User } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Billing" };

const NOTICE: Record<string, string> = { failed: "Your account is ready, but the checkout didn't open. You haven't been charged. Pick a plan below to try again.", subscribed: "You already have a plan, so nothing was bought.",
  refunded: "Your refund is on its way. Banks usually take 5 to 10 days to show it." };

export default async function Billing({ searchParams }: PageProps<"/billing">) {
  const q = await searchParams;
  let user = await currentUser();
  if (!user) redirect("/login?next=/billing");
  const s = demo() ? null : stripe(), id = q.session_id, notice = typeof q.notice === "string" ? q.notice : "";
  let paid = false, waiting = false;
  if (s && typeof id === "string" && /^cs_\w+$/.test(id)) {
    // Stripe's webhook usually gets here first. This covers the times it is slow, or not set up yet.
    try {
      const session = await s.checkout.sessions.retrieve(id);
      // Coming back to an old receipt after a refund shouldn't say it was paid.
      if (session.client_reference_id === user.id && !one("SELECT id FROM payments WHERE id=? AND refundedAt IS NOT NULL", id)) { paid = await fulfil(s, session); waiting = !paid; }
    } catch (e) { console.error("[billing]", (e as Error).message); waiting = true; }
    user = one<User>("SELECT * FROM users WHERE id=?", user.id)!;
  } else if (s) user = await refresh(s, user);
  const refund = s && refundable(user.id);
  const full = unlimited(user), next = safeNext(q.next, "/dashboard");
  const until = user.planExpiresAt && new Date(user.planExpiresAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <h1 className="h1">Billing</h1>
      {paid && <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-accent-hi/50 bg-accent/10 px-5 py-4"><p><b className="font-semibold">Payment received.</b> {full ? "Every export and coach email is unlocked." : "Your next game's reels and your recruiting page are unlocked."}</p><Link href={next} className="btn btn-go">Continue</Link></div>}
      {waiting && <p role="status" className="panel px-5 py-4">Stripe is still confirming your payment. Your plan switches on by itself, usually within a minute. Refresh this page to check.</p>}
      {notice === "setup" ? <SetupNotice text={`Your account is ready. ${SETUP}`} /> : Object.hasOwn(NOTICE, notice) && <p role="status" className="panel px-5 py-4">{NOTICE[notice]}</p>}
      <section className="panel grid gap-5 p-6 sm:flex sm:items-center sm:justify-between">
        <div><p className="text-sm text-dim">Your plan</p><p className="mt-0.5 text-2xl font-bold tracking-[-0.02em]">{planName(user.plan)}</p>
          <p className="mt-1 text-dim">{full ? `Paid through ${until}.` : user.plan === "first_game" ? user.gameCredits ? `${user.gameCredits} ${user.gameCredits === 1 ? "game" : "games"} left to export.` : "Your pass is used. Reels from that game stay unlocked."
            : user.plan === "free" ? "Your first game is free to upload and tag. Pick a plan to export or add more." : `Ended ${until}. Update your card to switch it back on.`}</p></div>
        {user.stripeCustomerId && <ManageBilling main={full}>{user.stripeSubscriptionId ? "Cancel or Update Card" : "Receipts and Card"}</ManageBilling>}
      </section>
      {!full && <section><h2 className="h2 mb-4">{user.plan === "first_game" ? "Get more" : "Plans"}</h2><PlanChoices role={user.role} next={next} /></section>}
      {refund && <RefundButton what={planName(refund.plan)} />}
      <p className="text-sm text-dim">Signed in as {user.email}</p>
    </div>
  );
}
