import { newId, one, run } from "@/lib/db";
import { demo } from "@/lib/env";
import { fail, str } from "@/lib/http";

/** First call logs an open and returns an id. Later calls with that id report seconds watched. */
export async function POST(req: Request) {
  if (demo()) return Response.json({ id: null });
  const b = await req.json();
  if (b.id) {
    const s = Math.min(36000, Number(b.seconds) || 0);
    run("UPDATE views SET watched=1, seconds=max(seconds,?) WHERE id=?", s, str(b.id, 40));
    return Response.json({ ok: true });
  }
  const player = str(b.player_id, 40);
  if (!one("SELECT id FROM players WHERE id=?", player)) return fail("Player not found.", 404);
  const ua = req.headers.get("user-agent") ?? "";
  if (/bot|crawl|spider|preview|facebookexternalhit|slack|whatsapp/i.test(ua)) return Response.json({ id: null });
  const device = /iPad|Tablet/i.test(ua) ? "Tablet" : /Mobi|iPhone|Android/i.test(ua) ? "Phone" : "Computer";
  const id = newId();
  run("INSERT INTO views (id,player_id,device) VALUES (?,?,?)", id, player, device);
  // The link in an outreach email names the program it went to.
  run("UPDATE outreach SET status='Viewed', updated_at=datetime('now') WHERE player_id=? AND status='Sent' AND (id=? OR program_id=?)", player, str(b.campaign, 80), str(b.campaign, 80));
  return Response.json({ id });
}
