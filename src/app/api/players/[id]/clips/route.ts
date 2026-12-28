import { deny } from "@/lib/access";
import { all, one } from "@/lib/db";
import { fail } from "@/lib/http";
import { currentUser } from "@/lib/auth";
import { unlimited } from "@/lib/plans";
import { beats } from "@/lib/music";
import { builderClips } from "@/lib/reels";

/** Every tagged play for a player, with the ones to start a reel from. */
export async function GET(req: Request, ctx: RouteContext<"/api/players/[id]/clips">) {
  const { id } = await ctx.params;
  const no = await deny("player", id, "read");
  if (no) return no;
  if (!one("SELECT id FROM players WHERE id=?", id)) return fail("Player not found.", 404);
  const user = await currentUser();
  return Response.json({
    ...builderClips(id, new URL(req.url).searchParams.get("kind") === "social" ? "social" : "coach"),
    beats: beats(), song: one<{ title: string }>("SELECT title FROM songs WHERE player_id=?", id)?.title ?? null,
    // So the builder can say before a First-Game Pass is used up.
    passes: user && !unlimited(user) ? user.gameCredits : 0,
    unlocked: all<{ id: string }>("SELECT g.id FROM games g JOIN players p ON p.team_id=g.team_id WHERE p.id=? AND g.unlocked=1", id).map((g) => g.id),
  });
}
