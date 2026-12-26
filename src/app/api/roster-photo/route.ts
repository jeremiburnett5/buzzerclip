import { member } from "@/lib/access";
import { aiEnabled, readRosterPhoto } from "@/lib/ai";
import { fail } from "@/lib/http";
import { readUpload, toJpeg } from "@/lib/photo";

/** Reads the players off a photo of a printed roster or scorebook. The photo isn't kept. */
export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  if (!aiEnabled()) return fail("Photo reading isn't turned on here. Type the players in, or paste the roster.", 503);
  const data = await readUpload(req);
  if (typeof data === "string") return fail(data);
  let jpeg: Buffer;
  try { jpeg = await toJpeg(data, "scale='min(2000,iw)':'min(2000,ih)':force_original_aspect_ratio=decrease"); }
  catch { return fail("That photo couldn't be read. Try another one."); }
  try { return Response.json({ players: await readRosterPhoto(jpeg.toString("base64")) }); }
  catch (e) { console.error("[roster photo]", e); return fail("The photo couldn't be read this time. Try again, or type the players in.", 502); }
}
