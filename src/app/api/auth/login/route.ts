import { checkPassword, findUser, forgive, missed, startSession, tooMany } from "@/lib/auth";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";

export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so there are no accounts to sign in to.", 403);
  const b = await req.json().catch(() => ({})), email = str(b.email, 200).toLowerCase();
  if (tooMany(email)) return fail("Too many wrong passwords. Wait 15 minutes and try again.", 429);
  const user = findUser(email);
  if (typeof b.password !== "string" || b.password.length > 200 || !checkPassword(b.password, user?.passwordHash)) {
    missed(email);
    return fail("That email and password don't match.", 401);
  }
  forgive(email);
  await startSession(req, user!.id);
  return Response.json({ ok: true });
}
