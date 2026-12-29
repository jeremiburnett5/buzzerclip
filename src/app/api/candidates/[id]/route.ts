import { deny } from "@/lib/access";
import { one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { clipOf, readSpot } from "@/lib/review";
import { isPlayType, type Candidate, type Game } from "@/lib/types";

/** Keeps, drops or corrects one play automatic clipping found. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/candidates/[id]">) {
  const { id } = await ctx.params, no = await deny("candidate", id);
  if (no) return no;
  const c = one<Candidate>("SELECT * FROM ai_candidates WHERE id=?", id)!, g = one<Game>("SELECT * FROM games WHERE id=?", c.game_id)!, b = await req.json().catch(() => ({}));
  if (["", "keep", "drop"].includes(b.review)) c.review = b.review;
  if (isPlayType(b.type)) c.type = b.type;
  if ("player_id" in b) {
    c.player_id = str(b.player_id) || null;
    if (c.player_id && !one("SELECT id FROM players WHERE id=? AND team_id=?", c.player_id, g.team_id)) return fail("That player is not on this team.");
  }
  if ("spot" in b) {
    const { start, end } = clipOf(c, g.duration), s = readSpot(b.spot, start, end);
    if (!s) return fail("Pick a moment inside the clip, then tap the player.");
    if (s.t === null) c.spot_by = ""; else Object.assign(c, { loc_t: s.t, loc_x: s.x, loc_y: s.y, spot_by: "hand" });
  }
  run("UPDATE ai_candidates SET review=?, type=?, player_id=?, loc_t=?, loc_x=?, loc_y=?, spot_by=? WHERE id=?", c.review, c.type, c.player_id, c.loc_t, c.loc_x, c.loc_y, c.spot_by, id);
  return Response.json({ play: c });
}
