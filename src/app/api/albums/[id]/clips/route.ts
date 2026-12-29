import { deny } from "@/lib/access";
import { addToAlbum, clipById, clipFromTag } from "@/lib/albums";
import { one, run } from "@/lib/db";
import { str } from "@/lib/http";

/** Adds a scouting clip, or a play tagged by hand in one of the coach's own games. */
export async function POST(req: Request, ctx: RouteContext<"/api/albums/[id]/clips">) {
  const { id } = await ctx.params, no = await deny("album", id);
  if (no) return no;
  const b = await req.json().catch(() => ({})), tag = str(b.tag_id), clip = str(b.clip_id);
  const nope = tag ? await deny("tag", tag) : await deny("scout", clip);
  if (nope) return nope;
  const add = tag ? clipFromTag(one<{ opponent_id: string }>("SELECT opponent_id FROM albums WHERE id=?", id)!.opponent_id, tag) : clip;
  addToAlbum(id, add);
  return Response.json({ clip: clipById(add) });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/albums/[id]/clips">) {
  const { id } = await ctx.params, no = await deny("album", id);
  if (no) return no;
  run("DELETE FROM album_clips WHERE album_id=? AND clip_id=?", id, str((await req.json().catch(() => ({}))).clip_id));
  return Response.json({ ok: true });
}
