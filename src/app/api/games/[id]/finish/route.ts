import { one } from "@/lib/db";
import { fail } from "@/lib/http";
import { finishLive } from "@/lib/ingest";
import type { Game } from "@/lib/types";

export async function POST(_req: Request, ctx: RouteContext<"/api/games/[id]/finish">) {
  const g = one<Game>("SELECT * FROM games WHERE id=?", (await ctx.params).id);
  if (!g) return fail("Game not found.", 404);
  if (g.source !== "live" || !["recording", "failed"].includes(g.status)) return fail("This recording is already finished.", 409);
  try {
    finishLive(g.id);
    return Response.json({ ok: true });
  } catch (e) {
    return fail((e as Error).message);
  }
}
