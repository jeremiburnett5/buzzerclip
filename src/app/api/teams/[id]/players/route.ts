import { deny } from "@/lib/access";
import { one } from "@/lib/db";
import { fail } from "@/lib/http";
import { addPlayer, readPlayer } from "@/lib/player-input";

export async function POST(req: Request, ctx: RouteContext<"/api/teams/[id]/players">) {
  const { id: team } = await ctx.params;
  const no = await deny("team", team);
  if (no) return no;
  const v = readPlayer(await req.json());
  if (typeof v === "string") return fail(v);
  if (one("SELECT id FROM players WHERE team_id=? AND jersey=?", team, v[1])) return fail(`#${v[1]} is already on this roster.`);
  return Response.json({ id: addPlayer(team, v) });
}
