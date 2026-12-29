import { deny } from "@/lib/access";
import { deleteOpponent, scoutBook } from "@/lib/albums";
import { one, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { jerseyOf } from "@/lib/plays";
import type { Opponent } from "@/lib/types";

export async function GET(_req: Request, ctx: RouteContext<"/api/opponents/[id]">) {
  const { id } = await ctx.params, no = await deny("opponent", id);
  return no ?? Response.json(scoutBook(one<Opponent>("SELECT * FROM opponents WHERE id=?", id)!));
}

/** Renames the opponent, or names one of their players by jersey. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/opponents/[id]">) {
  const { id } = await ctx.params, no = await deny("opponent", id);
  if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (b.jersey !== undefined) {
    const jersey = jerseyOf(b.jersey), name = str(b.name, 60);
    if (!jersey) return fail("Pick a jersey number first.");
    if (name) run("INSERT INTO opponent_players (opponent_id,jersey,name) VALUES (?,?,?) ON CONFLICT DO UPDATE SET name=excluded.name", id, jersey, name);
    else run("DELETE FROM opponent_players WHERE opponent_id=? AND jersey=?", id, jersey);
    return Response.json({ ok: true });
  }
  const name = str(b.name, 60);
  if (!name) return fail("Give the opponent a name.");
  run("UPDATE opponents SET name=? WHERE id=?", name, id);
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/opponents/[id]">) {
  const { id } = await ctx.params, no = await deny("opponent", id);
  if (no) return no;
  const why = await deleteOpponent(id);
  return why ? fail(why, 409) : Response.json({ ok: true });
}
