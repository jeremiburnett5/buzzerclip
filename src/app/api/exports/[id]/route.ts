import { deny } from "@/lib/access";
import { deleteExport } from "@/lib/albums";
import { fail } from "@/lib/http";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/exports/[id]">) {
  const { id } = await ctx.params, no = await deny("export", id);
  if (no) return no;
  const why = await deleteExport(id);
  return why ? fail(why, 409) : Response.json({ ok: true });
}
