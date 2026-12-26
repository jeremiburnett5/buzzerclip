import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import { Readable } from "node:stream";

/** `code` tells the page what to do next, such as opening the upgrade window. */
export const fail = (error: string, status = 400, code?: string) => Response.json({ error, ...(code && { code }) }, { status });
export const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Serves a file with byte ranges, which browsers (Safari above all) need for seeking. */
export async function sendFile(req: Request, file: string, type: string, download?: string) {
  const size = (await fsp.stat(file).catch(() => null))?.size;
  if (size == null) return fail("Not found", 404);
  const headers: Record<string, string> = {
    "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=0, must-revalidate",
  };
  if (download) headers["Content-Disposition"] = `attachment; filename="${download.replace(/[^\w.-]+/g, "-")}"`;
  let start = 0, end = size - 1, status = 200;
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
    else start = Math.max(0, size - Number(m[2]));
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  const stream = fs.createReadStream(file, { start, end });
  return new Response(Readable.toWeb(stream) as unknown as ReadableStream, { status, headers });
}
