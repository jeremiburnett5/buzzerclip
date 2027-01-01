import { currentUser, findUser, newReset } from "@/lib/auth";
import { one, run } from "@/lib/db";
import { demo } from "@/lib/env";
import { fail } from "@/lib/http";
import { isOwner } from "@/lib/owner";

/** A one-hour link for choosing a new password, for the owner to send to the address that asked. Only for messages from someone with an account. */
export async function POST(req: Request, ctx: RouteContext<"/api/contact/[id]">) {
  if (demo()) return fail("This is a view-only demo, so nothing can be added or changed.", 403);
  if (!isOwner(await currentUser())) return fail("Not found.", 404);
  const m = one<{ email: string }>("SELECT email FROM contact_messages WHERE id=?", (await ctx.params).id), user = m && findUser(m.email);
  if (!user) return fail("Nobody has an account with that email.", 404);
  const token = newReset(user.id);
  return token ? Response.json({ url: `${(process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin).replace(/\/+$/, "")}/reset-password?token=${token}` }) : fail("That's 3 links in a short time. Wait a few minutes.", 429);
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/contact/[id]">) {
  if (demo()) return fail("This is a view-only demo, so nothing can be added or changed.", 403);
  if (!isOwner(await currentUser())) return fail("Not found.", 404);
  run("DELETE FROM contact_messages WHERE id=?", (await ctx.params).id);
  return Response.json({ ok: true });
}
