import { member } from "@/lib/access";
import { db, newId, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { addPlayer, readPlayer } from "@/lib/player-input";
import { findCode } from "@/lib/promo";

/** Creates a profile for one athlete, with a team of their own to hold their games. */
export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  const b = await req.json();
  const v = readPlayer(b);
  if (typeof v === "string") return fail(v);
  const code = str(b.code, 20) ? findCode(b.code) : undefined;
  if (str(b.code, 20) && !code) return fail("That promo code isn't active.");
  const id = db().transaction(() => {
    const team = newId();
    run("INSERT INTO teams (id,userId,name,sport) VALUES (?,?,?,'Basketball')", team, user.id, str(b.team, 60) || `${v[0]}'s team`);
    const player = addPlayer(team, v);
    // Kept for checkout, which is where it takes $2 off and counts as a use.
    if (code) run("UPDATE users SET referredByCode=? WHERE id=?", code.code, user.id);
    return player;
  })();
  return Response.json({ id });
}
