import path from "node:path";
import { dirs, one } from "@/lib/db";
import { fail, sendFile } from "@/lib/http";

export async function GET(req: Request, ctx: RouteContext<"/media/[kind]/[id]">) {
  const { kind, id } = await ctx.params;
  if (kind !== "game" && kind !== "reel") return fail("Not found", 404);
  const q = new URL(req.url).searchParams;
  // The path comes from a database row, never from the address.
  const row = kind === "game" ? one<{ id: string; name: string }>("SELECT id, title name FROM games WHERE id=? AND file IS NOT NULL", id)
    : one<{ id: string; name: string }>("SELECT r.id, p.name||' '||r.kind||' reel' name FROM reels r JOIN players p ON p.id=r.player_id WHERE r.id=? AND r.file IS NOT NULL", id);
  if (!row) return fail("Not found", 404);
  const dir = kind === "game" ? dirs.games : dirs.reels;
  if (q.has("poster")) return sendFile(req, path.join(dir, `${row.id}.jpg`), "image/jpeg");
  return sendFile(req, path.join(dir, `${row.id}.mp4`), "video/mp4", q.has("download") ? `${row.name}.mp4` : undefined);
}
