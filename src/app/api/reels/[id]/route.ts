import { deny } from "@/lib/access";
import { one, removeMedia, run } from "@/lib/db";
import { fail } from "@/lib/http";
import type { Reel } from "@/lib/types";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/reels/[id]">) {
  const { id } = await ctx.params, no = await deny("reel", id);
  if (no) return no;
  const r = one<Reel>("SELECT * FROM reels WHERE id=?", id);
  if (!r) return fail("Reel not found.", 404);
  if (r.status === "queued" || r.status === "rendering") return fail("Wait for this reel to finish first.", 409);
  run("DELETE FROM reels WHERE id=?", r.id);
  await removeMedia("reels", r.id);
  return Response.json({ ok: true });
}
