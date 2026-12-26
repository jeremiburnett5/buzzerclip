import fsp from "node:fs/promises";
import path from "node:path";
import { deny } from "@/lib/access";
import { dirs, removeMedia, run } from "@/lib/db";
import { fail } from "@/lib/http";
import { readUpload, toJpeg } from "@/lib/photo";

/** Saves a square headshot. */
export async function PUT(req: Request, ctx: RouteContext<"/api/players/[id]/photo">) {
  const { id } = await ctx.params;
  const no = await deny("player", id);
  if (no) return no;
  const data = await readUpload(req);
  if (typeof data === "string") return fail(data);
  try {
    // Square crop that favors the top of the photo, where the face usually is.
    await fsp.writeFile(path.join(dirs.photos, `${id}.jpg`), await toJpeg(data, "crop='min(iw,ih)':'min(iw,ih)':(iw-ow)/2:(ih-oh)*0.2,scale=900:900"));
  } catch {
    return fail("That photo couldn't be read. Try another one.");
  }
  const photo = Date.now();
  run("UPDATE players SET photo=? WHERE id=?", photo, id);
  return Response.json({ photo });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/players/[id]/photo">) {
  const { id } = await ctx.params;
  const no = await deny("player", id);
  if (no) return no;
  run("UPDATE players SET photo=0 WHERE id=?", id);
  await removeMedia("photos", id);
  return Response.json({ ok: true });
}
