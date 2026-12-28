import fsp from "node:fs/promises";
import path from "node:path";
import { deny } from "@/lib/access";
import { all, dirs, one, removeMedia, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { dropUpload } from "@/lib/ingest";
import type { Team } from "@/lib/types";

/** Renames a team or changes its season. Anything left out stays as it was. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  const { id } = await ctx.params, no = await deny("team", id);
  if (no) return no;
  const t = one<Team>("SELECT * FROM teams WHERE id=?", id), b = await req.json().catch(() => ({}));
  if (!t) return fail("Team not found.", 404);
  const name = b.name === undefined ? t.name : str(b.name, 60), season = b.season === undefined ? t.season : str(b.season, 40);
  if (!name) return fail("Give the team a name.");
  run("UPDATE teams SET name=?, season=? WHERE id=?", name, season, id);
  return Response.json({ id, name, season });
}

/** Deletes a team with its players, games, plays and reels, and every file they had. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/teams/[id]">) {
  const { id } = await ctx.params, no = await deny("team", id);
  if (no) return no;
  const ids = (sql: string) => all<{ id: string }>(sql, id).map((r) => r.id);
  const inTeam = "SELECT id FROM players WHERE team_id=?";
  if (one("SELECT id FROM games WHERE team_id=? AND (status='processing' OR ai_status='running')", id) || one(`SELECT id FROM reels WHERE status IN ('queued','rendering') AND player_id IN (${inTeam})`, id))
    return fail("A video or reel on this team is still being worked on. Wait for it to finish first.", 409);
  const games = ids("SELECT id FROM games WHERE team_id=?"), players = ids(inTeam), reels = ids(`SELECT id FROM reels WHERE player_id IN (${inTeam})`);
  for (const g of games) await dropUpload(g);
  run("DELETE FROM teams WHERE id=?", id);
  for (const g of games) { await removeMedia("games", g); await fsp.rm(path.join(/* turbopackIgnore: true */ dirs.live, g), { recursive: true, force: true }); }
  for (const p of players) { await removeMedia("photos", p); await removeMedia("songs", p); }
  for (const r of reels) await removeMedia("reels", r);
  return Response.json({ ok: true });
}
