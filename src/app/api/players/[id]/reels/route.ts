import { all, one } from "@/lib/db";
import { fail } from "@/lib/http";
import { createReel, type Cut } from "@/lib/reels";
import type { Reel } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/players/[id]/reels">) {
  return Response.json({ reels: all<Reel>("SELECT * FROM reels WHERE player_id=? ORDER BY created_at DESC", (await ctx.params).id) });
}

export async function POST(req: Request, ctx: RouteContext<"/api/players/[id]/reels">) {
  const { id } = await ctx.params;
  if (!one("SELECT id FROM players WHERE id=?", id)) return fail("Player not found.", 404);
  const b = await req.json().catch(() => ({}));
  if (b.kind !== "coach" && b.kind !== "social") return fail("Unknown reel type.");
  if (b.framing != null && b.framing !== "full" && b.framing !== "zoomed") return fail("Unknown framing.");
  // `clips` carries the reel builder's order and trims. `tags` is a plain list of plays.
  let cuts: Cut[] | undefined;
  if (Array.isArray(b.clips)) {
    if (!b.clips.length) return fail("Pick at least one clip.");
    if (b.clips.length > 60) return fail("A reel can have up to 60 clips.");
    if (!b.clips.every((c: unknown) => !!c && typeof (c as Cut).id === "string" && [(c as Cut).start, (c as Cut).end].every((n) => n === undefined || Number.isFinite(n)))) return fail("Clip times must be numbers.");
    cuts = b.clips.map((c: Cut) => ({ id: c.id, start: c.start, end: c.end }));
  } else if (Array.isArray(b.tags)) cuts = b.tags.slice(0, 60).map((x: unknown) => ({ id: String(x) }));
  try {
    return Response.json({ id: createReel(id, b.kind, cuts, b.framing ?? "full") });
  } catch (e) {
    return fail((e as Error).message);
  }
}
