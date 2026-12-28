import { deny } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { gameLimit, NeedsPlan } from "@/lib/billing";
import { one, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { maxMb, saveUpload, TooBig } from "@/lib/ingest";
import type { Game } from "@/lib/types";

// The file is the raw request body, streamed to disk, so multi-gigabyte games never sit in memory.
export async function PUT(req: Request, ctx: RouteContext<"/api/games/[id]/file">) {
  const { id: gameId } = await ctx.params, no = await deny("game", gameId);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", gameId);
  if (!g) return fail("Game not found.", 404);
  if (g.source !== "upload" || !["waiting", "failed"].includes(g.status)) return fail("This game already has video.", 409);
  if (!req.body) return fail("No file was sent.");
  try { gameLimit((await currentUser())!, g.id); } catch (e) { if (e instanceof NeedsPlan) return fail(e.message, 402, "upgrade"); throw e; }
  if (Number(req.headers.get("content-length")) > maxMb() * 2 ** 20) return fail(new TooBig().message, 413);
  try {
    await saveUpload(g.id, req.body);
    return Response.json({ ok: true });
  } catch (e) {
    const big = e instanceof TooBig, why = big ? e.message : "The upload was interrupted.";
    run("UPDATE games SET status='failed', error=? WHERE id=?", why, g.id);
    return fail(why, big ? 413 : 400);
  }
}
