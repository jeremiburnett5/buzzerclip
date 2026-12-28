import "server-only";
import Stripe from "stripe";
import type { User } from "./auth";
import { db, newId, one, run } from "./db";
import { devUnlock } from "./env";
import { isPlan, PLANS, PROMO_CENTS, type Interval, type PaidPlan } from "./plans";
import { findCode } from "./promo";

/** Says why something needs a plan. API routes turn it into a 402, which opens the upgrade window. */
export class NeedsPlan extends Error {}

export const SETUP = "Payments aren't switched on yet. Add STRIPE_SECRET_KEY to .env.local, then restart the app.";

let client: { key: string; stripe: Stripe } | undefined;
/** Null until STRIPE_SECRET_KEY is set. STRIPE_API_BASE is only for tests, which use a stand-in. */
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  if (client?.key === key) return client.stripe;
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  client = { key, stripe: new Stripe(key, base ? { host: base.hostname, port: base.port, protocol: base.protocol === "http:" ? "http" : "https" } : {}) };
  return client.stripe;
}

/** The public address. Read by name at run time, since NEXT_PUBLIC_ values are otherwise fixed when the app is built. */
export function appUrl(req: Request) {
  const name = "NEXT_PUBLIC_APP_URL", set = process.env[name]?.trim().replace(/\/+$/, "");
  return set || new URL(req.headers.get("origin") ?? req.url).origin;
}

// STRIPE_PRICE_FIRST_GAME, STRIPE_PRICE_FIRST_GAME_PROMO, STRIPE_PRICE_ATHLETE_MONTH, STRIPE_PRICE_ATHLETE_YEAR and so on.
const priceId = (plan: PaidPlan, end = "") => process.env[`STRIPE_PRICE_${plan.toUpperCase()}${end}`]?.trim() || null;

function lineItem(plan: PaidPlan, interval: Interval, promo: boolean): Stripe.Checkout.SessionCreateParams.LineItem {
  const p = PLANS[plan], id = priceId(plan, p.once ? (promo ? "_PROMO" : "") : `_${interval.toUpperCase()}`);
  if (id) return { price: id, quantity: 1 };
  return { quantity: 1, price_data: { currency: "usd", product_data: { name: `Tapd ${p.name}` }, unit_amount: p.once ? (promo ? PROMO_CENTS : p.once) : p[interval]!, ...(!p.once && { recurring: { interval } }) } };
}

export async function createCheckout(s: Stripe, user: User, o: { plan: PaidPlan; interval: Interval; code: string | null; url: string; next: string }) {
  const once = !!PLANS[o.plan].once, metadata = { userId: user.id, plan: o.plan, ...(!once && { interval: o.interval }), ...(o.code && { promoCode: o.code }) };
  const make = (customer: string | null) => s.checkout.sessions.create({
    mode: once ? "payment" : "subscription", line_items: [lineItem(o.plan, o.interval, !!o.code)], client_reference_id: user.id, metadata,
    ...(customer ? { customer } : { customer_email: user.email, ...(once && { customer_creation: "always" as const }) }),
    ...(!once && { subscription_data: { metadata } }),
    success_url: `${o.url}/billing?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(o.next)}`,
    cancel_url: `${o.url}${o.next}`,
  });
  try { return await make(user.stripeCustomerId); } catch (e) {
    // A customer made with test keys doesn't exist once live keys are in, so start them fresh.
    if (user.stripeCustomerId && e instanceof Stripe.errors.StripeInvalidRequestError && e.code === "resource_missing" && e.param === "customer") return make(null);
    throw e;
  }
}

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

/** Which plan a subscription is for. The price decides, since someone can switch plans in Stripe's portal. */
function planOf(sub: Stripe.Subscription): PaidPlan | null {
  const price = sub.items.data[0]?.price, every = price?.recurring?.interval;
  for (const k of ["athlete", "team", "program"] as const) for (const i of ["month", "year"] as const)
    if (price && (price.id === priceId(k, `_${i.toUpperCase()}`) || (every === i && price.unit_amount === PLANS[k][i]))) return k;
  return isPlan(sub.metadata.plan) ? sub.metadata.plan : null;
}

/** Copies a subscription's current state from Stripe onto its owner. Safe to repeat. */
export function saveSubscription(sub: Stripe.Subscription) {
  const customer = idOf(sub.customer);
  const user = one<User>("SELECT * FROM users WHERE stripeSubscriptionId=?", sub.id)
    ?? (sub.metadata.userId ? one<User>("SELECT * FROM users WHERE id=?", sub.metadata.userId) : undefined)
    ?? one<User>("SELECT * FROM users WHERE stripeCustomerId=?", customer);
  if (!user) return;
  const plan = planOf(sub);
  // While a card is being retried (past_due) the plan keeps working. Stripe ends it if every retry fails.
  if (plan && ["active", "trialing", "past_due"].includes(sub.status)) {
    const end = sub.items.data[0]?.current_period_end;
    run("UPDATE users SET plan=?, stripeSubscriptionId=?, stripeCustomerId=?, planExpiresAt=? WHERE id=?", plan, sub.id, customer, end ? new Date(end * 1000).toISOString() : null, user.id);
  } else if (user.stripeSubscriptionId === sub.id && sub.status !== "incomplete") {
    // News about an old subscription never ends a newer one. A First-Game Pass bought earlier is kept.
    const pass = one("SELECT id FROM payments WHERE userId=? AND plan='first_game' AND refundedAt IS NULL", user.id);
    run("UPDATE users SET plan=?, stripeSubscriptionId=NULL, planExpiresAt=NULL WHERE id=?", pass ? "first_game" : "free", user.id);
  }
}

/** Reads someone's subscription from Stripe again, in case a webhook never arrived. */
export async function refresh(s: Stripe, user: User) {
  if (!user.stripeSubscriptionId) return user;
  try { saveSubscription(await s.subscriptions.retrieve(user.stripeSubscriptionId)); } catch (e) { console.error("[billing]", (e as Error).message); }
  return one<User>("SELECT * FROM users WHERE id=?", user.id)!;
}

/** Hands over what was bought, once per checkout however many times Stripe or the browser tells us about it. */
export async function fulfil(s: Stripe, session: Stripe.Checkout.Session) {
  const { userId, plan, promoCode, interval } = session.metadata ?? {};
  if (session.status !== "complete" || session.payment_status === "unpaid" || !isPlan(plan) || !one("SELECT id FROM users WHERE id=?", userId)) return false;
  const sub = idOf(session.subscription);
  if (sub) saveSubscription(await s.subscriptions.retrieve(sub));
  db().transaction(() => {
    if (!run("INSERT OR IGNORE INTO payments (id,userId,plan,amount) VALUES (?,?,?,?)", session.id, userId, plan, session.amount_total ?? 0).changes) return;
    const customer = idOf(session.customer);
    if (customer) run("UPDATE users SET stripeCustomerId=? WHERE id=?", customer, userId);
    if (plan === "first_game") run("UPDATE users SET gameCredits=gameCredits+1, plan=CASE plan WHEN 'free' THEN 'first_game' ELSE plan END WHERE id=?", userId);
    const code = promoCode ? findCode(promoCode) : undefined;
    if (code) run("INSERT INTO ambassador_referrals (id,code,userId,plan,amount,paymentId,yearly) VALUES (?,?,?,?,?,?,?)", newId(), code.code, userId, plan, session.amount_total ?? 0, session.id, interval === "year" ? 1 : 0);
  })();
  return true;
}

/** Free accounts keep one game. Uploads that never arrived don't count, and `except` leaves out the game being filled. */
export function gameLimit(user: User, except = "") {
  if (user.plan !== "free" || user.gameCredits > 0) return;
  if (one("SELECT g.id FROM games g JOIN teams t ON t.id=g.team_id WHERE t.userId=? AND g.id<>? AND g.status NOT IN ('waiting','failed')", user.id, except)) throw new NeedsPlan("Free accounts include 1 game upload. Upgrade to add more games.");
}

/** Uses a First-Game Pass on a game's first export. Later reels from that game are free. */
export function spendPass(user: User, games: string[]) {
  db().transaction(() => {
    const locked = games.filter((id) => !one("SELECT id FROM games WHERE id=? AND unlocked=1", id));
    if (!locked.length) return;
    const have = one<{ n: number }>("SELECT gameCredits n FROM users WHERE id=?", user.id)!.n;
    if (locked.length > have) throw new NeedsPlan(have ? `Your pass covers ${have === 1 ? "one game" : `${have} games`}, and these clips need ${locked.length}. Keep to one game, or go unlimited.`
      : user.plan === "first_game" ? "Your First-Game Pass is used. Get another for this game, or go unlimited." : "Uploading and tagging your first game is free. Pick a plan to export this reel.");
    run("UPDATE users SET gameCredits=gameCredits-? WHERE id=?", locked.length, user.id);
    for (const id of locked) run("UPDATE games SET unlocked=1 WHERE id=?", id);
  })();
}

/** A recruiting page is public once its owner has bought any plan, and stays up after that, since coaches may have the link. */
export const everPaid = (userId: string) => devUnlock() || !!one("SELECT id FROM users u WHERE id=? AND (plan<>'free' OR EXISTS (SELECT 1 FROM payments WHERE userId=u.id AND refundedAt IS NULL))", userId);

export const REFUND_DAYS = 7;
type Payment = { id: string; plan: PaidPlan };
/** The purchase the First-Reel Guarantee covers: someone's first player plan, for a week. */
export function refundable(userId: string) {
  const first = one<Payment & { open: number }>(`SELECT id, plan, refundedAt IS NULL AND createdAt > datetime('now', '-${REFUND_DAYS} days') open
    FROM payments WHERE userId=? AND plan IN ('first_game','athlete') ORDER BY createdAt, rowid LIMIT 1`, userId);
  return first?.open ? first : undefined;
}

/** Ends a subscription if there is one, sends the money back, then takes back what was bought. Answers false if there is nothing to refund. */
export async function refund(s: Stripe, user: User) {
  const pay = refundable(user.id);
  // Claimed first, so two clicks can't both go through.
  if (!pay || !run("UPDATE payments SET refundedAt=datetime('now') WHERE id=? AND refundedAt IS NULL", pay.id).changes) return false;
  try {
    const session = await s.checkout.sessions.retrieve(pay.id), subId = idOf(session.subscription);
    let intent = idOf(session.payment_intent), charge: string | null = null;
    if (!intent && session.invoice) {
      const paid = (await s.invoices.retrieve(idOf(session.invoice)!, { expand: ["payments"] })).payments?.data.find((p) => p.status === "paid")?.payment;
      intent = idOf(paid?.payment_intent); charge = idOf(paid?.charge);
    }
    if (!intent && !charge) throw new Error(`No charge found for ${pay.id}`);
    // Before the money moves, so a refund can never leave a plan running that would bill again.
    if (subId) {
      const sub = await s.subscriptions.retrieve(subId);
      saveSubscription(sub.status === "canceled" ? sub : await s.subscriptions.cancel(subId));
    }
    try { await s.refunds.create(intent ? { payment_intent: intent } : { charge: charge! }, { idempotencyKey: `tapd-refund-${pay.id}` }); }
    // Already sent back, for example from the Stripe dashboard.
    catch (e) { if (!(e instanceof Stripe.errors.StripeError && e.code === "charge_already_refunded")) throw e; }
  } catch (e) {
    run("UPDATE payments SET refundedAt=NULL WHERE id=?", pay.id);
    throw e;
  }
  db().transaction(() => {
    run("DELETE FROM ambassador_referrals WHERE paymentId=?", pay.id);
    if (pay.plan !== "first_game") return;
    // An unused pass is taken back. A used one locks the game it opened.
    if (!run("UPDATE users SET gameCredits=gameCredits-1 WHERE id=? AND gameCredits>0", user.id).changes)
      run("UPDATE games SET unlocked=0 WHERE id=(SELECT g.id FROM games g JOIN teams t ON t.id=g.team_id WHERE t.userId=? AND g.unlocked=1 ORDER BY g.created_at, g.rowid LIMIT 1)", user.id);
    if (!one("SELECT id FROM payments WHERE userId=? AND plan='first_game' AND refundedAt IS NULL", user.id)) run("UPDATE users SET plan='free' WHERE id=? AND plan='first_game'", user.id);
  })();
  return true;
}
