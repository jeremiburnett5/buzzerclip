import { deny } from "@/lib/access";
import { one, run } from "@/lib/db";
import { MAX_WORDS, words } from "@/lib/email";
import { fail, str } from "@/lib/http";
import { ASK_FIRST, mayWrite } from "@/lib/send";
import { OUTREACH, type Outreach, type Player } from "@/lib/types";

export async function PATCH(req: Request, ctx: RouteContext<"/api/outreach/[id]">) {
  const { id } = await ctx.params, no = await deny("outreach", id);
  if (no) return no;
  const o = one<Outreach>("SELECT * FROM outreach WHERE id=?", id);
  if (!o) return fail("That email was not found.", 404);
  const b = await req.json();
  const status = b.status ?? o.status, subject = "subject" in b ? str(b.subject, 200) : o.subject, body = "body" in b ? str(b.body, 4000) : o.body;
  if (!OUTREACH.includes(status)) return fail("Unknown status.");
  if ("body" in b && words(body) > MAX_WORDS) return fail("Keep it under 75 words. Coaches skim.");
  if ((b.approve || (status !== "Matched" && status !== o.status)) && !mayWrite(one<Player>("SELECT * FROM players WHERE id=?", o.player_id)!)) return fail(ASK_FIRST, 409);
  // Approval is for these exact words, so new words need a new one.
  const same = subject === o.subject && body === o.body;
  run("UPDATE outreach SET status=?, subject=?, body=?, approved_at=CASE WHEN ? THEN datetime('now') WHEN ? THEN approved_at END, updated_at=datetime('now') WHERE id=?", status, subject, body, b.approve === true ? 1 : 0, same && b.approve !== false ? 1 : 0, id);
  return Response.json({ outreach: one<Outreach>("SELECT * FROM outreach WHERE id=?", id) });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/outreach/[id]">) {
  const { id } = await ctx.params, no = await deny("outreach", id);
  if (no) return no;
  run("DELETE FROM outreach WHERE id=?", id);
  return Response.json({ ok: true });
}
