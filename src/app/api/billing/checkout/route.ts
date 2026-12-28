import { member } from "@/lib/access";
import { appUrl, createCheckout, refresh, SETUP, stripe } from "@/lib/billing";
import { fail, str } from "@/lib/http";
import { isPlan, PLANS, safeNext, unlimited } from "@/lib/plans";
import { findCode } from "@/lib/promo";

/** Starts a Stripe Checkout and answers with the address to send the buyer to. */
export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  const b = await req.json().catch(() => ({})), interval = b.interval ?? "year", plan: unknown = b.plan;
  if (!isPlan(plan)) return fail("Pick a plan.");
  if (interval !== "month" && interval !== "year") return fail("Pick monthly or yearly.");
  const s = stripe();
  // A second subscription would bill twice. Plan changes happen in Stripe's portal.
  if (unlimited(s ? await refresh(s, user) : user)) return fail("You already have an unlimited plan. Open Billing to change it.", 409, "subscribed");
  const typed = str(b.promoCode, 20);
  let code = typed ? findCode(typed) : undefined;
  if (typed && !code) return fail("That promo code isn't active. Check the spelling.");
  if (code?.userId === user.id) return fail("You can't use your own promo code.");
  // Whoever sent them here still gets the credit, even if the code isn't typed in again.
  if (!typed && user.referredByCode) { code = findCode(user.referredByCode); if (code?.userId === user.id) code = undefined; }
  if (!s) return fail(SETUP, 503, "setup");
  try {
    const { url } = await createCheckout(s, user, { plan, interval, code: code?.code ?? null, url: appUrl(req), next: safeNext(b.next, PLANS[plan].role === "coach" ? "/dashboard?role=coach" : "/dashboard") });
    return Response.json({ url });
  } catch (e) {
    console.error("[checkout]", e);
    return fail("Stripe didn't open the checkout. You haven't been charged. Try again in a minute.", 502);
  }
}
