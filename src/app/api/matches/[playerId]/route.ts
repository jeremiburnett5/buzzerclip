import { deny } from "@/lib/access";
import { all, one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { fitList, matchPrograms } from "@/lib/match";
import type { Player, Program } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/matches/[playerId]">) {
  const { playerId } = await ctx.params, no = await deny("player", playerId, "read");
  if (no) return no;
  const p = one<Player>("SELECT * FROM players WHERE id=?", playerId);
  if (!p) return fail("Player not found.", 404);
  const team = one<{ sport: string }>("SELECT sport FROM teams WHERE id=?", p.team_id);
  if (team?.sport !== "Basketball") return fail("College matching is live for basketball. Other sports are early access.", 409);
  const list = fitList(matchPrograms(p, all<Program>("SELECT * FROM programs WHERE squad=?", p.squad)));
  return Response.json({ list: list.map((m) => ({ id: m.program.id, name: m.program.name, division: m.program.division, conference: m.program.conference, state: m.program.state, score: m.score, why: m.why })), approved: !!p.list_ok_at });
}

export async function POST(req: Request, ctx: RouteContext<"/api/matches/[playerId]">) {
  const { playerId } = await ctx.params, no = await deny("player", playerId);
  if (no) return no;
  const p = one<Player>("SELECT * FROM players WHERE id=?", playerId);
  if (!p) return fail("Player not found.", 404);
  const b = await req.json().catch(() => ({}));
  const ids = Array.isArray(b.ids) ? b.ids.map((x: unknown) => str(x, 80)).filter(Boolean) : [];
  if (ids.length < 1) return fail("Keep at least one program on the list.");
  const list = fitList(matchPrograms(p, all<Program>("SELECT * FROM programs WHERE squad=?", p.squad)));
  const allow = new Set(list.map((m) => m.program.id));
  if (ids.some((id: string) => !allow.has(id))) return fail("That program isn't on this athlete's list.");
  run("DELETE FROM match_picks WHERE player_id=?", playerId);
  for (const m of list) run("INSERT INTO match_picks (player_id,program_id,score,approved) VALUES (?,?,?,?)", playerId, m.program.id, m.score, ids.includes(m.program.id) ? 1 : 0);
  if (b.approve) run("UPDATE players SET list_ok_at=datetime('now') WHERE id=?", playerId);
  if (b.parent_ok) run("UPDATE players SET parent_ok_at=datetime('now') WHERE id=?", playerId);
  if (typeof b.adult === "boolean") run("UPDATE players SET adult=? WHERE id=?", b.adult ? 1 : 0, playerId);
  if (b.parent_email) run("UPDATE players SET parent_email=? WHERE id=?", str(b.parent_email, 120), playerId);
  return Response.json({ ok: true, approved: !!one<{ list_ok_at: string | null }>("SELECT list_ok_at FROM players WHERE id=?", playerId)?.list_ok_at });
}
