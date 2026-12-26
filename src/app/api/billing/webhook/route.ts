import type Stripe from "stripe";
import { fulfil, saveSubscription, SETUP, stripe } from "@/lib/billing";
import { demo } from "@/lib/env";
import { fail } from "@/lib/http";

/** Stripe calls this when someone pays, renews, changes plan or cancels. */
export async function POST(req: Request) {
  const s = demo() ? null : stripe();
  if (!s) return fail(SETUP, 503, "setup");
  const body = await req.text(), secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  let event: Stripe.Event;
  try {
    // Without a signing secret anyone could post a made-up payment here, so only the event's id is used and Stripe is asked for the rest.
    event = secret ? s.webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", secret) : await s.events.retrieve(String(JSON.parse(body).id));
  } catch { return fail("This event didn't come from Stripe.", 400); }
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await fulfil(s, event.data.object); break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        // Events can arrive out of order, so read the subscription as it is now.
        saveSubscription(await s.subscriptions.retrieve(event.data.object.id));
    }
  } catch (e) {
    // Any answer but 2xx makes Stripe send it again later.
    console.error("[stripe webhook]", event.type, e);
    return fail("That event couldn't be saved.", 500);
  }
  return Response.json({ received: true });
}
