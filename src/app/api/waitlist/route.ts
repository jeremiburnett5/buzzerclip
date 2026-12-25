import { run } from "@/lib/db";
import { fail, str } from "@/lib/http";

export async function POST(req: Request) {
  const email = str((await req.json()).email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Check the email address.");
  // The answer is the same for an email that's already on the list.
  run("INSERT OR IGNORE INTO waitlist (email) VALUES (?)", email);
  return Response.json({ ok: true });
}
