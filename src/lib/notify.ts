import "server-only";
import { one } from "./db";
import { canMail, mailUrl, sendMail } from "./mail";
import { NO_BOARD } from "./types";

// Sent when slow work ends, so nobody has to keep a tab open. Does nothing until email is set up,
// and a message that can't be sent never fails the job it's about.
async function tell(to: string | undefined, subject: string, text: string) {
  if (!to || !canMail()) return;
  try { await sendMail(to, subject, `${text}\n\nDon't want these emails? ${mailUrl()}/contact?about=unsubscribe\n`); } catch (e) { console.error("[mail]", (e as Error).message); }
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

/** Finding plays has ended. `note` says what it couldn't get to, if anything. Takes the place of the "ready to tag" email. */
export async function playsReady(id: string, note: string) {
  const g = one<{ title: string; email: string; opponent_id: string | null; name: string | null }>(`SELECT g.title, u.email, g.opponent_id, o.name FROM games g JOIN teams t ON t.id=g.team_id JOIN users u ON u.id=t.userId
    LEFT JOIN opponents o ON o.id=g.opponent_id WHERE g.id=?`, id);
  if (!g) return;
  if (note === NO_BOARD) return tell(g.email, "Your game is ready", `"${line(g.title)}" is ready to watch. We couldn't see a scoreboard in it, so we didn't look for plays.\n\n${NO_BOARD}\n\nOpen it in the Film Room, where you can also tag plays by hand:\n${mailUrl()}/games/${id}\n`);
  const more = note ? `\n${note}\n` : "";
  if (g.opponent_id) return tell(g.email, note ? "Your scouting clips are ready, but some film was missed" : "Your scouting clips are ready", `"${line(g.title)}" is sorted into albums for ${line(g.name ?? "")}.\n${more}\nOpen them:\n${mailUrl()}/scouting/${g.opponent_id}\n`);
  await tell(g.email, note ? "Your plays are ready, but some film was missed" : "Your plays are ready to review", `We looked through "${line(g.title)}".\n${more}\nKeep or drop each play:\n${mailUrl()}/games/${id}/review\n`);
}

export async function playsFailed(id: string) {
  const g = one<{ title: string; email: string }>("SELECT g.title, u.email FROM games g JOIN teams t ON t.id=g.team_id JOIN users u ON u.id=t.userId WHERE g.id=?", id);
  await tell(g?.email, "We couldn't finish finding your plays", `"${line(g?.title ?? "")}" is ready, but finding plays automatically stopped partway.\n\nYou can try again or tag plays by hand in the Film Room:\n${mailUrl()}/games/${id}\n`);
}
