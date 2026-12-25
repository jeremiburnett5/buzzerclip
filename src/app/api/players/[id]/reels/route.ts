import { all, one } from "@/lib/db";
import { fail } from "@/lib/http";
import { createReel } from "@/lib/reels";
import type { Reel } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/players/[id]/reels">) {
  return Response.json({ reels: all<Reel>("SELECT * FROM reels WHERE player_id=? ORDER BY created_at DESC", (await ctx.params).id) });
}

export async function POST(req: Request, ctx: RouteContext<"/api/players/[id]/reels">) {
  const { id } = await ctx.params;
  if (!one("SELECT id FROM players WHERE id=?", id)) return fail("Player not found.", 404);
  const b = await req.json();
  if (b.kind !== "coach" && b.kind !== "social") return fail("Unknown reel type.");
  try {
    return Response.json({ id: createReel(id, b.kind, Array.isArray(b.tags) ? b.tags.map(String).slice(0, 60) : undefined) });
  } catch (e) {
    return fail((e as Error).message);
  }
}
