import { newId, run } from "@/lib/db";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";
import { isSide, isWho, sportPage } from "@/lib/sport-pages";
import { utmText } from "@/lib/utm";

/** Early access to a sport, or a sport someone typed because it isn't listed. */
export async function POST(req: Request) {
  if (demo()) return fail("This is a view-only demo, so nothing can be added or changed.", 403);
  const b = await req.json().catch(() => null) ?? {}, email = str(b.email, 200).toLowerCase(), utm = utmText(b.utm), typed = str(b.typed, 60);
  if ((email || !typed) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Check the email address.");
  if (typed) {
    run("INSERT OR IGNORE INTO early_access (id,email,sport,typed,utm) VALUES (?,?,?,1,?)", newId(), email, typed, utm);
    return Response.json({ ok: true });
  }
  const sport = sportPage(b.sport);
  if (!sport) return fail("Pick a sport.");
  if (!isSide(b.side)) return fail("Pick girls', boys' or co-ed.");
  if (!isWho(b.who)) return fail("Tell us if you're a parent, player or coach.");
  // The answer is the same for someone who's already on the list.
  run(`INSERT INTO early_access (id,email,sport,side,who,utm) VALUES (?,?,?,?,?,?)
    ON CONFLICT(email,sport,side) WHERE email<>'' DO UPDATE SET who=excluded.who`, newId(), email, sport.slug, b.side, b.who, utm);
  return Response.json({ ok: true });
}
