import { deny } from "@/lib/access";
import { aiEnabled, startDetect } from "@/lib/ai";
import { one } from "@/lib/db";
import { fail } from "@/lib/http";
import type { Game } from "@/lib/types";

export async function POST(_req: Request, ctx: RouteContext<"/api/games/[id]/detect">) {
  const { id } = await ctx.params, no = await deny("game", id);
  if (no) return no;
  if (!aiEnabled()) return fail("Auto-detect isn't available yet. You can tag plays by hand.");
  const g = one<Game>("SELECT * FROM games WHERE id=?", id);
  if (!g || g.status !== "ready") return fail("This game is not ready yet.", 409);
  if (g.ai_status === "running") return fail("AI is already watching this game.", 409);
  startDetect(g.id);
  return Response.json({ ok: true });
}
