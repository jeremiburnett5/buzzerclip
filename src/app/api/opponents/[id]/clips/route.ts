import { deny } from "@/lib/access";
import { clipById, clipFromTag, isLabel } from "@/lib/albums";
import { fail, str } from "@/lib/http";

/** Puts a play tagged by hand into one of the opponent's automatic albums. */
export async function POST(req: Request, ctx: RouteContext<"/api/opponents/[id]/clips">) {
  const { id } = await ctx.params, no = await deny("opponent", id);
  if (no) return no;
  const label = new URL(req.url).searchParams.get("label"), tag = str((await req.json().catch(() => ({}))).tag_id);
  if (!isLabel(label)) return fail("Pick an album.");
  return await deny("tag", tag) ?? Response.json({ clip: clipById(clipFromTag(id, tag, label)) });
}
