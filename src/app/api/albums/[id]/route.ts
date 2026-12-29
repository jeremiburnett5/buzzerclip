import { deny } from "@/lib/access";
import { db, run } from "@/lib/db";
import { fail, str } from "@/lib/http";

/** Renames an album, or puts its clips in a new order. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/albums/[id]">) {
  const { id } = await ctx.params, no = await deny("album", id);
  if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (b.name !== undefined) {
    const name = str(b.name, 60);
    if (!name) return fail("Give the album a name.");
    run("UPDATE albums SET name=? WHERE id=?", name, id);
  }
  if (Array.isArray(b.clips)) db().transaction(() => b.clips.forEach((c: unknown, i: number) => run("UPDATE album_clips SET idx=? WHERE album_id=? AND clip_id=?", i + 1, id, String(c))))();
  return Response.json({ ok: true });
}

/** Deletes the album. Its clips stay in the other albums. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/albums/[id]">) {
  const { id } = await ctx.params, no = await deny("album", id);
  if (no) return no;
  run("DELETE FROM albums WHERE id=?", id);
  return Response.json({ ok: true });
}
