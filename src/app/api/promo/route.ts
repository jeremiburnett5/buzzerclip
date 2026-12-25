import { fail } from "@/lib/http";
import { findCode, PROMO_PRICE } from "@/lib/promo";

export async function POST(req: Request) {
  const c = findCode((await req.json()).code);
  return c ? Response.json({ code: c.code, owner: c.owner, price: PROMO_PRICE }) : fail("That code isn't active. Check the spelling.", 404);
}
