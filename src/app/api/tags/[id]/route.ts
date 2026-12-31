import { deny } from "@/lib/access";
import { one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { readSpot } from "@/lib/review";
import { isPlayType, type Game, type Tag } from "@/lib/types";

export async function PATCH(req: Request, ctx: RouteContext<"/api/tags/[id]">) {
  const { id } = await ctx.params, no = await deny("tag", id);
  if (no) return no;
  const tag = one<Tag>("SELECT * FROM tags WHERE id=?", id);
  if (!tag) return fail("Play not found.", 404);
  const g = one<Game>("SELECT * FROM games WHERE id=?", tag.game_id)!;
  const b = await req.json();
  const n = { ...tag };
  if (isPlayType(b.type)) n.type = b.type;
  if ("starred" in b) n.starred = b.starred ? 1 : 0;
  if ("note" in b) n.note = str(b.note, 200);
  if ("player_id" in b) {
    n.player_id = str(b.player_id) || null;
    if (n.player_id && !one("SELECT id FROM players WHERE id=? AND team_id=?", n.player_id, g.team_id)) return fail("That player is not on this team.");
  }
  if ("start" in b) n.start = Number(b.start);
  if ("end" in b) n.end = Number(b.end);
  if (!Number.isFinite(n.start) || !Number.isFinite(n.end)) return fail("Clip times must be numbers.");
  if (g.status === "ready") { n.start = Math.max(0, n.start); n.end = Math.min(g.duration, n.end); }
  if (n.end - n.start < 0.99) return fail("A clip has to be at least 1 second long.");
  if ("spot" in b) {
    const s = readSpot(b.spot, n.start, n.end);
    if (!s) return fail("Pick a moment inside the clip, then tap the player.");
    Object.assign(n, { spot_t: s.t, spot_x: s.x, spot_y: s.y, spot_by: s.t === null ? "" : "hand" });
  }
  run("UPDATE tags SET type=?,starred=?,note=?,player_id=?,start=?,end=?,spot_t=?,spot_x=?,spot_y=?,spot_by=? WHERE id=?", n.type, n.starred, n.note, n.player_id, n.start, n.end, n.spot_t, n.spot_x, n.spot_y, n.spot_by, n.id);
  return Response.json({ tag: n });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/tags/[id]">) {
  const { id } = await ctx.params, no = await deny("tag", id);
  if (no) return no;
  run("DELETE FROM tags WHERE id=?", id);
  return Response.json({ ok: true });
}
