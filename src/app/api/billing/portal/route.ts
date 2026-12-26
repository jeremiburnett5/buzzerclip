import { member } from "@/lib/access";
import { appUrl, SETUP, stripe } from "@/lib/billing";
import { fail } from "@/lib/http";

/** Opens Stripe's own page for cancelling, changing plans and updating a card. */
export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  const s = stripe();
  if (!s) return fail(SETUP, 503, "setup");
  if (!user.stripeCustomerId) return fail("There's nothing to manage yet. Pick a plan first.", 409);
  try {
    return Response.json({ url: (await s.billingPortal.sessions.create({ customer: user.stripeCustomerId, return_url: `${appUrl(req)}/billing` })).url });
  } catch (e) {
    console.error("[portal]", e);
    return fail("Stripe didn't open the billing page. If this is a new Stripe account, turn on the Customer Portal in its settings first.", 502);
  }
}
