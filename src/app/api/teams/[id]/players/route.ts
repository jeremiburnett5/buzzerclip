import { one } from "@/lib/db";
import { fail } from "@/lib/http";
import { addPlayer, readPlayer } from "@/lib/player-input";

export async function POST(req: Request, ctx: RouteContext<"/api/teams/[id]/players">) {
  const { id: team } = await ctx.params;
  if (!one("SELECT id FROM teams WHERE id=?", team)) return fail("Team not found.", 404);
  const v = readPlayer(await req.json());
  if (typeof v === "string") return fail(v);
  if (one("SELECT id FROM players WHERE team_id=? AND jersey=?", team, v[1])) return fail(`#${v[1]} is already on this roster.`);
  return Response.json({ id: addPlayer(team, v) });
}
