import { deny } from "@/lib/access";
import { exportAlbum } from "@/lib/albums";
import { one } from "@/lib/db";
import { fail, str } from "@/lib/http";
import type { Opponent } from "@/lib/types";

/** Makes one 16:9 video from the clips on screen, in the background. */
export async function POST(req: Request, ctx: RouteContext<"/api/opponents/[id]/exports">) {
  const { id } = await ctx.params, no = await deny("opponent", id);
  if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (!Array.isArray(b.clips)) return fail("Pick an album to export.");
  try {
    return Response.json({ id: exportAlbum(one<Opponent>("SELECT * FROM opponents WHERE id=?", id)!, str(b.title, 120) || "Scouting clips", b.clips.map(String)) });
  } catch (e) { return fail((e as Error).message); }
}
