import { deny } from "@/lib/access";
import { all, one, removeMedia, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { COLUMNS, readPlayer } from "@/lib/player-input";
import type { Player } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const { id } = await ctx.params, no = await deny("player", id, "read");
  if (no) return no;
  const p = one<Player>("SELECT team_id FROM players WHERE id=?", id);
  return p ? Response.json({ team: p.team_id }) : fail("Player not found.", 404);
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const { id } = await ctx.params;
  const no = await deny("player", id);
  if (no) return no;
  const p = one<Player>("SELECT * FROM players WHERE id=?", id);
  if (!p) return fail("Player not found.", 404);
  const b = await req.json(), v = readPlayer({ ...p, ...b });
  if (typeof v === "string") return fail(v);
  if (one("SELECT id FROM players WHERE team_id=? AND jersey=? AND id<>?", p.team_id, v[1], id)) return fail(`#${v[1]} is already on this roster.`);
  run(`UPDATE players SET ${COLUMNS.map((c) => `${c}=?`)} WHERE id=?`, ...v, id);
  // A player on a team of their own can name it. Shared teams keep the name their coach gave them.
  const team = str(b.team, 60);
  if (team) run("UPDATE teams SET name=? WHERE id=? AND (SELECT count(*) FROM players WHERE team_id=teams.id)=1", team, p.team_id);
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/players/[id]">) {
  const { id } = await ctx.params;
  const no = await deny("player", id);
  if (no) return no;
  const reels = all<{ id: string }>("SELECT id FROM reels WHERE player_id=?", id);
  run("DELETE FROM players WHERE id=?", id);
  await removeMedia("photos", id);
  await removeMedia("songs", id);
  for (const r of reels) await removeMedia("reels", r.id);
  return Response.json({ ok: true });
}
