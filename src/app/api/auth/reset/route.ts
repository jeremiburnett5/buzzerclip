import { resetPassword, startSession } from "@/lib/auth";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";

export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so there are no accounts to sign in to.", 403);
  const b = await req.json().catch(() => ({})), password = typeof b.password === "string" ? b.password : "";
  if (password.length < 8 || password.length > 200) return fail("Use a password with at least 8 characters.");
  const userId = resetPassword(str(b.token, 100), password);
  if (!userId) return fail("This link has expired or was already used. Ask for a new one.", 410);
  await startSession(req, userId);
  return Response.json({ ok: true });
}
