import { deny } from "@/lib/access";
import { newId, run } from "@/lib/db";
import { fail, str } from "@/lib/http";

export async function POST(req: Request, ctx: RouteContext<"/api/opponents/[id]/albums">) {
  const { id: opponent } = await ctx.params, no = await deny("opponent", opponent);
  if (no) return no;
  const name = str((await req.json().catch(() => ({}))).name, 60), id = newId();
  if (!name) return fail("Give the album a name.");
  run("INSERT INTO albums (id,opponent_id,name) VALUES (?,?,?)", id, opponent, name);
  return Response.json({ id });
}
