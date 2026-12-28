import fsp from "node:fs/promises";
import path from "node:path";
import { deny } from "@/lib/access";
import { all, dirs, one, removeMedia, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { dropUpload } from "@/lib/ingest";
import type { Game, Tag } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/games/[id]">) {
  const { id } = await ctx.params, no = await deny("game", id, "read");
  if (no) return no;
  const game = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!game) return fail("Game not found.", 404);
  return Response.json({ game, tags: all<Tag>("SELECT * FROM tags WHERE game_id=? ORDER BY t", game.id) });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/games/[id]">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!g) return fail("Game not found.", 404);
  if (g.status === "processing" || g.ai_status === "running") return fail("Wait for this game to finish processing first.", 409);
  await dropUpload(g.id);
  run("DELETE FROM games WHERE id=?", g.id);
  await removeMedia("games", g.id);
  await fsp.rm(path.join(/* turbopackIgnore: true */ dirs.live, g.id), { recursive: true, force: true });
  return Response.json({ ok: true });
}
