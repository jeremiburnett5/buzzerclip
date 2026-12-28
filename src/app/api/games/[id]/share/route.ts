import { deny } from "@/lib/access";
import { one, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { shareGame } from "@/lib/share";

/** Makes the game's view-only link, or gives back the one it has. { reset: true } swaps it for a new one. */
export async function POST(req: Request, ctx: RouteContext<"/api/games/[id]/share">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  if (!one("SELECT id FROM games WHERE id=? AND status='ready'", id)) return fail("This game's video isn't ready yet.", 409);
  const b = await req.json().catch(() => ({}));
  return Response.json({ path: `/share/game/${shareGame(id, b?.reset === true)}` });
}

/** Turns the link off. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/games/[id]/share">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  run("DELETE FROM shares WHERE game_id=?", id);
  return Response.json({ ok: true });
}
