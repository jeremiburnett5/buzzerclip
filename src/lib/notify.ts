import "server-only";
import { one } from "./db";
import { canMail, mailUrl, sendMail } from "./mail";

// Sent when slow work ends, so nobody has to keep a tab open. Does nothing until email is set up,
// and a message that can't be sent never fails the job it's about.
async function tell(to: string | undefined, subject: string, text: string) {
  if (!to || !canMail()) return;
  try { await sendMail(to, subject, text); } catch (e) { console.error("[mail]", (e as Error).message); }
}
const line = (s: string) => s.replace(/\s+/g, " ").trim();

export async function gameReady(id: string) {
  const g = one<{ title: string; email: string }>("SELECT g.title, u.email FROM games g JOIN teams t ON t.id=g.team_id JOIN users u ON u.id=t.userId WHERE g.id=? AND g.status='ready'", id);
  await tell(g?.email, "Your game is ready to tag", `"${line(g?.title ?? "")}" is ready.\n\nOpen it in the Film Room:\n${mailUrl()}/games/${id}\n`);
}

export async function reelReady(id: string) {
  const r = one<{ name: string; player_id: string; kind: string; email: string }>(`SELECT p.name, r.player_id, r.kind, u.email FROM reels r JOIN players p ON p.id=r.player_id
    JOIN teams t ON t.id=p.team_id JOIN users u ON u.id=t.userId WHERE r.id=? AND r.status='ready'`, id);
  await tell(r?.email, "Your highlight reel is ready", `${line(r?.name ?? "")}'s ${r?.kind === "social" ? "9:16 social" : "16:9 coach"} reel is ready.

Watch it:\n${mailUrl()}/media/reel/${id}\n\nDownload it:\n${mailUrl()}/media/reel/${id}?download\n\nSee every reel:\n${mailUrl()}/studio/${r?.player_id}\n`);
}
