import { aiEnabled, startDetect } from "@/lib/ai";
import { one } from "@/lib/db";
import { fail } from "@/lib/http";
import type { Game } from "@/lib/types";

export async function POST(_req: Request, ctx: RouteContext<"/api/games/[id]/detect">) {
  if (!aiEnabled()) return fail("AI detection is off. Add ANTHROPIC_API_KEY to .env.local and restart.");
  const g = one<Game>("SELECT * FROM games WHERE id=?", (await ctx.params).id);
  if (!g || g.status !== "ready") return fail("This game is not ready yet.", 409);
  if (g.ai_status === "running") return fail("AI is already watching this game.", 409);
  startDetect(g.id);
  return Response.json({ ok: true });
}
