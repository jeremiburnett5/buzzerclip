import { member } from "@/lib/access";
import { refund, SETUP, stripe } from "@/lib/billing";
import { fail } from "@/lib/http";

/** The First-Reel Guarantee: a full refund of someone's first player plan, within a week of buying it. */
export async function POST() {
  const user = await member();
  if (user instanceof Response) return user;
  const s = stripe();
  if (!s) return fail(SETUP, 503, "setup");
  try {
    return (await refund(s, user)) ? Response.json({ ok: true }) : fail("There's no purchase to refund. The guarantee covers your first player plan for 7 days.", 409);
  } catch (e) {
    console.error("[refund]", e);
    return fail("The refund didn't go through. Try again in a minute.", 502);
  }
}
