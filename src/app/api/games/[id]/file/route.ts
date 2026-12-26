import { deny } from "@/lib/access";
import { one, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { saveUpload } from "@/lib/ingest";
import type { Game } from "@/lib/types";

// The file is the raw request body, streamed to disk, so multi-gigabyte games never sit in memory.
export async function PUT(req: Request, ctx: RouteContext<"/api/games/[id]/file">) {
  const { id: gameId } = await ctx.params, no = await deny("game", gameId);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", gameId);
  if (!g) return fail("Game not found.", 404);
  if (g.source !== "upload" || !["waiting", "failed"].includes(g.status)) return fail("This game already has video.", 409);
  if (!req.body) return fail("No file was sent.");
  try {
    await saveUpload(g.id, req.body);
    return Response.json({ ok: true });
  } catch {
    run("UPDATE games SET status='failed', error='The upload was interrupted.' WHERE id=?", g.id);
    return fail("The upload was interrupted.");
  }
}
