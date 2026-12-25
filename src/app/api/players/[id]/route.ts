import { all, one, removeMedia, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { readPlayer } from "@/lib/player-input";
import type { Player } from "@/lib/types";

export async function PATCH(req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const { id } = await ctx.params;
  const p = one<Player>("SELECT * FROM players WHERE id=?", id);
  if (!p) return fail("Player not found.", 404);
  const v = readPlayer({ ...p, ...(await req.json()) });
  if (typeof v === "string") return fail(v);
  if (one("SELECT id FROM players WHERE team_id=? AND jersey=? AND id<>?", p.team_id, v[1], id)) return fail(`#${v[1]} is already on this roster.`);
  run("UPDATE players SET name=?,jersey=?,position=?,grad_year=?,height=?,gpa=?,bio=?,city=?,state=?,squad=? WHERE id=?", ...v, id);
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const { id } = await ctx.params;
  const reels = all<{ id: string }>("SELECT id FROM reels WHERE player_id=?", id);
  run("DELETE FROM players WHERE id=?", id);
  for (const r of reels) await removeMedia("reels", r.id);
  return Response.json({ ok: true });
}
