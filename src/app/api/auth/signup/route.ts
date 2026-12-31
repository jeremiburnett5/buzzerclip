import { createUser, findUser, startSession } from "@/lib/auth";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";
import { findCode } from "@/lib/promo";
import { utmText } from "@/lib/utm";

export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so accounts can't be made here.", 403);
  const b = await req.json().catch(() => ({}));
  const email = str(b.email, 200).toLowerCase(), name = str(b.name, 60), password = typeof b.password === "string" ? b.password : "";
  if (!name) return fail("Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Check the email address.");
  if (password.length < 8 || password.length > 200) return fail("Use a password with at least 8 characters.");
  if (b.role !== "player" && b.role !== "coach") return fail("Pick Player / Parent or Coach / Team.");
  if (findUser(email)) return fail("There's already an account with that email. Sign in instead.", 409);
  await startSession(req, createUser({ email, password, name, role: b.role, code: findCode(b.code)?.code ?? null, utm: utmText(b.utm) }));
  return Response.json({ ok: true });
}
