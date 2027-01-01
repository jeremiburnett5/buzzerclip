import { deny } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { blockedGame, startClips } from "@/lib/autoclip";
import { one, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { readTarget } from "@/lib/target";

/** Starts finding plays in a game, after saving who to look for if that was sent. */
export async function POST(req: Request, ctx: RouteContext<"/api/games/[id]/detect">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  const b = await req.json().catch(() => null);
  // A search that stopped partway carries on for whoever it was started for.
  if (b?.clip_mode && !one("SELECT game_id FROM ai_runs WHERE game_id=?", id)) {
    // Checked first, so a game that can't be searched again keeps what it was searched for.
    const why = blockedGame(id);
    if (why && !/ first\.$/.test(why)) return fail(why, 409);
    const aim = readTarget(b, (await currentUser())!.id);
    if (typeof aim === "string") return fail(aim);
    run("UPDATE games SET clip_mode=?, target_jersey=?, target_color=?, opponent_id=?, clip_speed=?, highlight_player_id=? WHERE id=?", aim.clip_mode, aim.target_jersey, aim.target_color, aim.opponent_id, aim.clip_speed, aim.highlight_player_id ?? null, id);
  }
  if (one<{ clip_mode: string }>("SELECT clip_mode FROM games WHERE id=?", id)?.clip_mode === "highlight") return fail("This highlight skips clipping.", 409);
  const why = startClips(id);
  return why ? fail(why, 409) : Response.json({ ok: true });
}
