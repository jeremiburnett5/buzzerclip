import { run } from "@/lib/db";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";

export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so nothing can be added or changed.", 403);
  const email = str((await req.json()).email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Check the email address.");
  // The answer is the same for an email that's already on the list.
  run("INSERT OR IGNORE INTO waitlist (email) VALUES (?)", email);
  return Response.json({ ok: true });
}
