import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { deny } from "@/lib/access";
import { dirs, one, run } from "@/lib/db";
import { fail } from "@/lib/http";
import type { Game } from "@/lib/types";

export async function PUT(req: Request, ctx: RouteContext<"/api/games/[id]/segments">) {
  const { id: gameId } = await ctx.params, no = await deny("game", gameId);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", gameId);
  if (!g) return fail("Game not found.", 404);
  if (g.status !== "recording") return fail("This recording is already finished.", 409);
  const q = new URL(req.url).searchParams;
  const idx = Number(q.get("idx")), started = Number(q.get("started"));
  if (!Number.isInteger(idx) || idx < 0 || !Number.isFinite(started) || !req.body) return fail("Bad video chunk.");
  const dir = path.join(dirs.live, g.id);
  await fsp.mkdir(dir, { recursive: true });
  const file = `s${idx}.${req.headers.get("content-type")?.includes("mp4") ? "mp4" : "webm"}`;
  await pipeline(Readable.fromWeb(req.body as Parameters<typeof Readable.fromWeb>[0]), fs.createWriteStream(path.join(dir, file)));
  // A retry of the same chunk replaces it.
  run("INSERT INTO segments (game_id,idx,started,file) VALUES (?,?,?,?) ON CONFLICT(game_id,idx) DO UPDATE SET started=excluded.started, file=excluded.file",
    g.id, idx, started, file);
  return Response.json({ ok: true });
}
