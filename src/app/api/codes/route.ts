import { deny, member } from "@/lib/access";
import { one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { findCode } from "@/lib/promo";

export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  const b = await req.json();
  const code = str(b.code, 20).toUpperCase(), player = str(b.player_id, 40) || null;
  const no = player && await deny("player", player);
  if (no) return no;
  const owner = player ? one<{ name: string }>("SELECT name FROM players WHERE id=?", player)?.name : str(b.owner, 60);
  if (!/^[A-Z0-9]{3,16}$/.test(code)) return fail("Use 3 to 16 letters and numbers, no spaces.");
  if (!owner) return fail("Say who the code belongs to.");
  if (findCode(code)) return fail("That code is taken.");
  run("INSERT INTO promo_codes (code,owner,player_id,userId) VALUES (?,?,?,?)", code, owner, player, user.id);
  return Response.json({ code });
}
