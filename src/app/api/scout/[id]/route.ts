import { deny } from "@/lib/access";
import { clipById, isLabel } from "@/lib/albums";
import { run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { jerseyOf } from "@/lib/plays";
import { RESULTS, SHOTS, TURNOVERS } from "@/lib/sports";

const among = (list: readonly (readonly [string, string])[], v: unknown) => v === "" || list.some(([id]) => id === v);

/** Saves a coach's correction to one clip. Nothing here calls the AI. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/scout/[id]">) {
  const { id } = await ctx.params, no = await deny("scout", id);
  if (no) return no;
  const c = clipById(id)!, b = await req.json().catch(() => ({}));
  if (Array.isArray(b.labels)) {
    c.labels = [...new Set<unknown>(b.labels)].filter(isLabel);
    if (!c.labels.length && c.source === "ai") return fail("Keep at least one label, or remove the clip.");
  }
  for (const [key, list] of [["shot", SHOTS], ["turnover", TURNOVERS], ["result", RESULTS]] as const) if (b[key] !== undefined) {
    if (!among(list, b[key])) return fail("That isn't one of the choices.");
    c[key] = b[key];
  }
  if (b.jersey !== undefined) c.jersey = jerseyOf(b.jersey);
  if (b.private_note !== undefined) c.private_note = str(b.private_note, 500);
  if (b.starred !== undefined) c.starred = b.starred ? 1 : 0;
  for (const edge of ["start", "end"] as const) if (b[edge] !== undefined) {
    if (!Number.isFinite(b[edge])) return fail("Clip times must be numbers.");
    c[edge] = Math.min(c.length, Math.max(0, b[edge]));
  }
  if (c.end - c.start < 1) return fail("A clip has to be at least 1 second long.");
  // Correcting what a clip is, or saying it's right, settles it. A star or a note doesn't.
  const settled = ["labels", "shot", "turnover", "result", "jersey"].some((k) => k in b) || b.unsure === 0;
  run("UPDATE scout_clips SET labels=?, shot=?, turnover=?, result=?, jersey=?, private_note=?, starred=?, start=?, end=?, unsure=?, edited=1 WHERE id=?",
    JSON.stringify(c.labels), c.shot, c.turnover, c.result, c.jersey, c.private_note, c.starred, c.start, c.end, settled ? 0 : c.unsure, id);
  return Response.json({ clip: clipById(id) });
}

/** Takes a clip out of every album. The film, and the play it came from, stay. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/scout/[id]">) {
  const { id } = await ctx.params, no = await deny("scout", id);
  if (no) return no;
  run("DELETE FROM album_clips WHERE clip_id=?", id);
  run("UPDATE scout_clips SET hidden=1, edited=1 WHERE id=?", id);
  return Response.json({ ok: true });
}
