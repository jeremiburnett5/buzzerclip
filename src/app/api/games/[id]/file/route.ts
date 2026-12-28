import { deny } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { gameLimit, NeedsPlan } from "@/lib/billing";
import { one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { maxBytes, received, savePiece, saveUpload, TooBig } from "@/lib/ingest";
import type { Game } from "@/lib/types";

/** Reads ?offset=&size=&key=, which say where a piece goes and which film it belongs to. */
function piece(req: Request) {
  const q = new URL(req.url).searchParams, total = Number(q.get("size")), offset = Number(q.get("offset"));
  return { asked: q.has("size"), total, offset, key: str(q.get("key"), 300), ok: Number.isSafeInteger(total) && total > 0 && Number.isSafeInteger(offset) && offset >= 0 && offset < total };
}

/** Where an upload that stopped should carry on from. */
export async function GET(req: Request, ctx: RouteContext<"/api/games/[id]/file">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", id), p = piece(req);
  if (!g) return fail("Game not found.", 404);
  if (!p.ok) return fail("Say which film this is.");
  const open = g.status === "waiting" || g.status === "failed";
  return Response.json({ received: open ? await received(id, p) : p.total, done: !open, error: g.status === "failed" ? g.error : null });
}

// The file is the raw request body, streamed to disk, so multi-gigabyte games never sit in memory.
// Without an address like the one above, the body is the whole film.
export async function PUT(req: Request, ctx: RouteContext<"/api/games/[id]/file">) {
  const { id: gameId } = await ctx.params, no = await deny("game", gameId);
  if (no) return no;
  const g = one<Game>("SELECT * FROM games WHERE id=?", gameId), p = piece(req);
  if (!g) return fail("Game not found.", 404);
  if (g.source === "live" || !["waiting", "failed"].includes(g.status)) return fail("This game already has video.", 409, "done");
  if (!req.body) return fail("No file was sent.");
  if (p.asked && !p.ok) return fail("That piece doesn't fit the film.");
  try { gameLimit((await currentUser())!, g.id); } catch (e) { if (e instanceof NeedsPlan) return fail(e.message, 402, "upgrade"); throw e; }
  if (Math.max(p.asked ? p.total : 0, Number(req.headers.get("content-length"))) > maxBytes()) return fail(new TooBig().message, 413);
  if (p.asked) try { return Response.json(await savePiece(g.id, p, req.body)); }
    catch (e) { return e instanceof TooBig ? fail("That piece doesn't fit the film.") : fail("The upload was interrupted.", 503); }
  try {
    await saveUpload(g.id, req.body);
    return Response.json({ ok: true });
  } catch (e) {
    const big = e instanceof TooBig, why = big ? e.message : "The upload was interrupted.";
    run("UPDATE games SET status='failed', error=? WHERE id=?", why, g.id);
    return fail(why, big ? 413 : 400);
  }
}
