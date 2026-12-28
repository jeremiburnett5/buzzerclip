import { deny } from "@/lib/access";
import { one, removeMedia, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { saveSong, SONG_MAX } from "@/lib/music";

/** The song a player uploaded for their own reels. The body is the file, and ?name= is what to call it. */
export async function PUT(req: Request, ctx: RouteContext<"/api/players/[id]/song">) {
  const { id } = await ctx.params, no = await deny("player", id);
  if (no) return no;
  if (!one("SELECT id FROM players WHERE id=?", id)) return fail("Player not found.", 404);
  const big = () => fail("That song is over 40 MB. Use an MP3 or M4A.", 413);
  if (Number(req.headers.get("content-length")) > SONG_MAX) return big();
  const parts: Uint8Array[] = [], from = req.body?.getReader();
  // Counted as it arrives, since a request doesn't have to say how big it is.
  for (let n = 0, r = await from?.read(); r && !r.done; r = await from!.read()) { if ((n += r.value.length) > SONG_MAX) { await from!.cancel(); return big(); } parts.push(r.value); }
  const title = str(new URL(req.url).searchParams.get("name"), 200).replace(/\.\w{2,4}$/, "").slice(0, 80) || "Your song";
  try { await saveSong(id, title, Buffer.concat(parts)); } catch (e) { return fail((e as Error).message); }
  return Response.json({ title });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/players/[id]/song">) {
  const { id } = await ctx.params, no = await deny("player", id);
  if (no) return no;
  run("DELETE FROM songs WHERE player_id=?", id);
  await removeMedia("songs", id);
  return Response.json({ ok: true });
}
