import { newId, one, run } from "@/lib/db";
import { isContactWho } from "@/lib/contact-form";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";

// Messages per visitor, kept in memory: 5, then a wait of up to an hour.
const HOUR = 36e5, EACH = 5;
const seen = new Map<string, { n: number; until: number }>();
function tooMany(who: string) {
  const now = Date.now();
  if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
  const s = seen.get(who);
  if (!s || s.until < now) { seen.set(who, { n: 1, until: now + HOUR }); return false; }
  return ++s.n > EACH;
}
const WAIT = "That's a lot of messages in a short time. Wait an hour and try again.";

/** Saves a message from the contact form for the site's owner. */
export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so messages can't be sent here.", 403);
  const b = await req.json().catch(() => null) ?? {};
  // People never see this box. Only a bot fills it in, and it gets the same answer as everyone else.
  if (str(b.website)) return Response.json({ ok: true });
  const name = str(b.name, 80), email = str(b.email, 200).toLowerCase(), message = str(b.message, 4000);
  if (!name) return fail("Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Check the email address.");
  if (!isContactWho(b.who)) return fail("Tell us if you're a parent, coach or athlete.");
  if (message.length < 5) return fail("Write a short message first.");
  const h = req.headers, ip = h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (tooMany(ip)) return fail(WAIT, 429);
  // These two hold even if someone keeps changing their address, or the server restarts.
  const day = (where: string, ...p: string[]) => one<{ n: number }>(`SELECT count(*) n FROM contact_messages WHERE created_at > datetime('now','-1 day') ${where}`, ...p)!.n;
  if (day("AND email=?", email) >= 10 || day("") >= 500) return fail(WAIT, 429);
  run("INSERT INTO contact_messages (id,name,email,who,message,source) VALUES (?,?,?,?,?,?)", newId(), name, email, b.who, message, str(b.about, 40));
  return Response.json({ ok: true });
}
