import { deny } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { NeedsPlan, spendPass } from "@/lib/billing";
import { all } from "@/lib/db";
import { fail } from "@/lib/http";
import { unlimited } from "@/lib/plans";
import { hasMusic } from "@/lib/music";
import { createReel, type Cut } from "@/lib/reels";
import { defaultLook, type Look, type Reel } from "@/lib/types";

const among = <T extends string>(v: unknown, list: readonly T[]): v is T => list.includes(v as T);
const share = (v: unknown) => typeof v === "number" && v >= 0 && v <= 100;
/** Fills in the choices left out, or says what's wrong with one. */
function readLook(b: Record<string, unknown>, kind: "coach" | "social", player: string): Look | string {
  const base = defaultLook(kind), { framing = base.framing, transition = base.transition, labels = base.labels } = b, m = b.music as Look["music"] | undefined;
  if (!among(framing, ["full", "zoomed"])) return "Unknown framing.";
  if (!among(transition, ["cut", "fade", "flash"])) return "Unknown transition.";
  if (typeof labels !== "boolean") return "Labels are on or off.";
  if (!m) return { framing, transition, labels, music: null };
  const { volume = 80, game = "low" } = m;
  if (!share(volume)) return "Music volume goes from 0 to 100.";
  if (!among(game, ["off", "low", "full"])) return "Unknown game audio setting.";
  if (typeof m.track !== "string" || !hasMusic(m.track, player)) return "That music isn't here any more. Pick another track.";
  return { framing, transition, labels, music: { track: m.track, volume, game } };
}

export async function GET(_req: Request, ctx: RouteContext<"/api/players/[id]/reels">) {
  const { id } = await ctx.params, no = await deny("player", id, "read");
  if (no) return no;
  return Response.json({ reels: all<Reel>("SELECT * FROM reels WHERE player_id=? ORDER BY created_at DESC", id) });
}

export async function POST(req: Request, ctx: RouteContext<"/api/players/[id]/reels">) {
  const { id } = await ctx.params;
  const no = await deny("player", id);
  if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (b.kind !== "coach" && b.kind !== "social") return fail("Unknown reel type.");
  const look = readLook(b, b.kind, id);
  if (typeof look === "string") return fail(look);
  // `clips` carries the reel builder's order and trims. `tags` is a plain list of plays.
  let cuts: Cut[] | undefined;
  if (Array.isArray(b.clips)) {
    if (!b.clips.length) return fail("Pick at least one clip.");
    if (b.clips.length > 60) return fail("A reel can have up to 60 clips.");
    if (!b.clips.every((c: unknown) => !!c && typeof (c as Cut).id === "string" && [(c as Cut).start, (c as Cut).end].every((n) => n === undefined || Number.isFinite(n)))) return fail("Clip times must be numbers.");
    cuts = b.clips.map((c: Cut) => ({ id: c.id, start: c.start, end: c.end }));
  } else if (Array.isArray(b.tags)) cuts = b.tags.slice(0, 60).map((x: unknown) => ({ id: String(x) }));
  try {
    const user = (await currentUser())!;
    return Response.json({ id: createReel(id, b.kind, cuts, look, unlimited(user) ? undefined : (games) => spendPass(user, games)) });
  } catch (e) {
    if (e instanceof NeedsPlan) return fail(e.message, 402, "upgrade");
    return fail((e as Error).message);
  }
}
