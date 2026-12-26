import { deny } from "@/lib/access";
import { newId, one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { isPlayType, playType, type Game, type Tag } from "@/lib/types";

export async function POST(req: Request, ctx: RouteContext<"/api/games/[id]/tags">) {
  const { id: gameId } = await ctx.params, no = await deny("game", gameId);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", gameId);
  if (!g) return fail("Game not found.", 404);
  const b = await req.json();
  const t = Number(b.t);
  if (!isPlayType(b.type) || !Number.isFinite(t) || t < 0) return fail("That play could not be saved.");
  const live = g.status === "recording";
  if (!live && g.status !== "ready") return fail("This game is still processing.", 409);
  const player = str(b.player_id) || null;
  if (player && !one("SELECT id FROM players WHERE id=? AND team_id=?", player, g.team_id)) return fail("That player is not on this team.");
  const k = playType(b.type), max = live ? Infinity : g.duration, at = Math.min(t, max);
  const id = newId();
  run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,source) VALUES (?,?,?,?,?,?,?,?)", id, g.id, player, b.type, at,
    Math.max(0, at - k.pre), Math.min(max, at + k.post), live ? "live" : "manual");
  return Response.json({ tag: one<Tag>("SELECT * FROM tags WHERE id=?", id) });
}
