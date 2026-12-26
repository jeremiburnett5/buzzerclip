import "server-only";
import fsp from "node:fs/promises";
import path from "node:path";
import { dirs, newId } from "./db";
import { ffmpeg } from "./ffmpeg";

const LIMIT = 15 * 1024 * 1024;
const isImage = (b: Buffer) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || b.subarray(1, 4).toString() === "PNG"
  || (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP");

/** Reads an uploaded photo, or returns a message to show. */
export async function readUpload(req: Request) {
  if (!req.body) return "Choose a photo first.";
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const c of req.body as unknown as AsyncIterable<Uint8Array>) {
    if ((size += c.length) > LIMIT) return "Choose a photo under 15 MB.";
    parts.push(c);
  }
  const data = Buffer.concat(parts);
  return isImage(data) ? data : "Use a JPG, PNG or WebP photo.";
}

/** Re-encodes a photo through an FFmpeg filter. This also drops the location data phones put in photos. */
export async function toJpeg(data: Buffer, filter: string) {
  const src = path.join(dirs.tmp, `photo-${newId()}`);
  try {
    await fsp.writeFile(src, data);
    await ffmpeg(["-i", src, "-frames:v", "1", "-update", "1", "-map_metadata", "-1", "-vf", filter, "-q:v", "3", `${src}.jpg`]);
    return await fsp.readFile(`${src}.jpg`);
  } finally {
    await Promise.all([src, `${src}.jpg`].map((f) => fsp.rm(f, { force: true })));
  }
}
