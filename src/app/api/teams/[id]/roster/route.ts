import { deny } from "@/lib/access";
import { all, db } from "@/lib/db";
import { fail } from "@/lib/http";
import { addPlayer, readPlayer } from "@/lib/player-input";
import { ROSTER_LIMIT } from "@/lib/roster";

/** Adds a whole roster at once. If any row is wrong, nothing is saved. */
export async function POST(req: Request, ctx: RouteContext<"/api/teams/[id]/roster">) {
  const { id: team } = await ctx.params;
  const no = await deny("team", team);
  if (no) return no;
  const { players } = await req.json();
  if (!Array.isArray(players) || !players.length) return fail("Add at least one player.");
  if (players.length > ROSTER_LIMIT) return fail(`Add up to ${ROSTER_LIMIT} players at a time.`);
  const taken = new Set(all<{ jersey: string }>("SELECT jersey FROM players WHERE team_id=?", team).map((p) => p.jersey));
  const ready: Exclude<ReturnType<typeof readPlayer>, string>[] = [];
  for (const [i, p] of players.entries()) {
    const v = readPlayer(p ?? {});
    if (typeof v === "string") return fail(`Row ${i + 1}: ${v}`);
    if (taken.has(String(v[1]))) return fail(`Row ${i + 1}: #${v[1]} is already on this roster.`);
    taken.add(String(v[1]));
    ready.push(v);
  }
  db().transaction(() => ready.forEach((v) => addPlayer(team, v)))();
  return Response.json({ added: ready.length });
}
