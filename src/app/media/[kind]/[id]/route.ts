import fs from "node:fs";
import path from "node:path";
import { deny } from "@/lib/access";
import { dirs, one } from "@/lib/db";
import { fail, sendFile } from "@/lib/http";

export async function GET(req: Request, ctx: RouteContext<"/media/[kind]/[id]">) {
  const { kind, id } = await ctx.params;
  // While a recruiting page is down, its photo and reels are only for the owner too.
  const off = kind === "photo" ? one<{ id: string }>("SELECT id FROM players WHERE id=? AND hidden_at IS NOT NULL", id)
    : kind === "reel" ? one<{ id: string }>("SELECT p.id FROM players p JOIN reels r ON r.player_id=p.id WHERE r.id=? AND p.hidden_at IS NOT NULL", id) : undefined;
  if (off) { const no = await deny("player", off.id, "read"); if (no) return no; }
  if (kind === "photo") return one("SELECT id FROM players WHERE id=? AND photo>0", id) ? sendFile(req, path.join(dirs.photos, `${id}.jpg`), "image/jpeg") : fail("Not found", 404);
  // A song someone uploaded is only for them.
  if (kind === "song") return await deny("player", id, "read") ?? (one("SELECT player_id FROM songs WHERE player_id=?", id) ? sendFile(req, path.join(dirs.songs, `${id}.m4a`), "audio/mp4") : fail("Not found", 404));
  // Scouting videos are only ever for the coach who made them.
  if (kind === "album") {
    const no = await deny("export", id), x = no ? undefined : one<{ title: string }>("SELECT title FROM album_exports WHERE id=? AND file IS NOT NULL", id);
    return no ?? (x ? sendFile(req, path.join(dirs.albums, `${id}.mp4`), "video/mp4", new URL(req.url).searchParams.has("download") ? `${x.title}.mp4` : undefined) : fail("Not found", 404));
  }
  if (kind !== "game" && kind !== "reel") return fail("Not found", 404);
  const q = new URL(req.url).searchParams;
  // The path comes from a database row, never from the address.
  const row = kind === "game" ? one<{ id: string; name: string }>("SELECT id, title name FROM games WHERE id=? AND file IS NOT NULL", id)
    : one<{ id: string; name: string }>("SELECT r.id, p.name||' '||r.kind||' reel' name FROM reels r JOIN players p ON p.id=r.player_id WHERE r.id=? AND r.file IS NOT NULL", id);
  if (!row) return fail("Not found", 404);
  const dir = kind === "game" ? dirs.games : dirs.reels;
  if (q.has("poster")) {
    const own = path.join(dir, `${row.id}.jpg`);
    return sendFile(req, kind === "game" && !fs.existsSync(own) ? path.join(process.cwd(), "public/images/film-room.jpg") : own, "image/jpeg");
  }
  // Reels, photos and stills are on recruiting pages, which open for anyone with the link. Whole games are for their owner.
  const no = kind === "game" && await deny("game", row.id, "read");
  if (no) return no;
  return sendFile(req, path.join(dir, `${row.id}.mp4`), "video/mp4", q.has("download") ? `${row.name}.mp4` : undefined);
}
