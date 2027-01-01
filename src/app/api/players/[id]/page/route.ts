import { deny } from "@/lib/access";
import { run } from "@/lib/db";
import { fail } from "@/lib/http";

/** Takes a recruiting page down, or puts it back up. */
export async function POST(req: Request, ctx: RouteContext<"/api/players/[id]/page">) {
  const { id } = await ctx.params, no = await deny("player", id);
  if (no) return no;
  const { on } = await req.json().catch(() => ({}));
  if (typeof on !== "boolean") return fail("Say whether the page is on.");
  run(`UPDATE players SET hidden_at=${on ? "NULL" : "datetime('now')"} WHERE id=?`, id);
  return Response.json({ ok: true });
}
