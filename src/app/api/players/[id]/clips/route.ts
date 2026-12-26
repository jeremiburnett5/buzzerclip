import { one } from "@/lib/db";
import { fail } from "@/lib/http";
import { builderClips } from "@/lib/reels";

/** Every tagged play for a player, with the ones to start a reel from. */
export async function GET(req: Request, ctx: RouteContext<"/api/players/[id]/clips">) {
  const { id } = await ctx.params;
  if (!one("SELECT id FROM players WHERE id=?", id)) return fail("Player not found.", 404);
  return Response.json(builderClips(id, new URL(req.url).searchParams.get("kind") === "social" ? "social" : "coach"));
}
