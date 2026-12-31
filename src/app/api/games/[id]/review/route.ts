import { deny } from "@/lib/access";
import { one, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { build, candidates } from "@/lib/review";
import type { Game } from "@/lib/types";

/** Keeps or drops many plays at once. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/games/[id]/review">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (!Array.isArray(b.ids) || !["", "keep", "drop"].includes(b.review)) return fail("Pick at least one play.");
  run("UPDATE ai_candidates SET review=? WHERE game_id=? AND id IN (SELECT value FROM json_each(?))", b.review, id, JSON.stringify(b.ids.map(String)));
  return Response.json({ ok: true });
}

/** Turns the kept plays into tagged plays, ready for the reel builder. */
export async function POST(_req: Request, ctx: RouteContext<"/api/games/[id]/review">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", id)!;
  if (g.ai_status === "running") return fail("We're still finding plays in this game.", 409);
  const kept = candidates(id).filter((c) => c.review === "keep");
  if (!kept.length) return fail("Keep at least one play first.");
  if (!kept.some((c) => c.player_id)) return fail("Pick a jersey for at least one play you kept, so we know whose reel it is.");
  return Response.json({ added: build(g) });
}
