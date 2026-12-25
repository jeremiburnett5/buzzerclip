import fsp from "node:fs/promises";
import path from "node:path";
import { dirs, newId, one, removeMedia, run } from "@/lib/db";
import { ffmpeg } from "@/lib/ffmpeg";
import { fail } from "@/lib/http";

const LIMIT = 15 * 1024 * 1024;
const isImage = (b: Buffer) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || b.subarray(1, 4).toString() === "PNG"
  || (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP");

/** Saves a square headshot. Re-encoding also drops the location data phones put in photos. */
export async function PUT(req: Request, ctx: RouteContext<"/api/players/[id]/photo">) {
  const { id } = await ctx.params;
  if (!one("SELECT id FROM players WHERE id=?", id)) return fail("Player not found.", 404);
  if (!req.body) return fail("Choose a photo first.");
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const c of req.body as unknown as AsyncIterable<Uint8Array>) {
    if ((size += c.length) > LIMIT) return fail("Choose a photo under 15 MB.", 413);
    parts.push(c);
  }
  const data = Buffer.concat(parts);
  if (!isImage(data)) return fail("Use a JPG, PNG or WebP photo.");
  const src = path.join(dirs.tmp, `photo-${newId()}`);
  try {
    await fsp.writeFile(src, data);
    // Square crop that favors the top of the photo, where the face usually is.
    await ffmpeg(["-i", src, "-frames:v", "1", "-update", "1", "-map_metadata", "-1", "-vf",
      "crop='min(iw,ih)':'min(iw,ih)':(iw-ow)/2:(ih-oh)*0.2,scale=900:900", "-q:v", "3", `${src}.jpg`]);
    await fsp.rename(`${src}.jpg`, path.join(dirs.photos, `${id}.jpg`));
  } catch {
    return fail("That photo couldn't be read. Try another one.");
  } finally {
    await Promise.all([src, `${src}.jpg`].map((f) => fsp.rm(f, { force: true })));
  }
  const photo = Date.now();
  run("UPDATE players SET photo=? WHERE id=?", photo, id);
  return Response.json({ photo });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/players/[id]/photo">) {
  const { id } = await ctx.params;
  run("UPDATE players SET photo=0 WHERE id=?", id);
  await removeMedia("photos", id);
  return Response.json({ ok: true });
}
