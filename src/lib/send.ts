import "server-only";
import { randomBytes } from "node:crypto";
import { contactOf } from "./contact";
import { all, newId, one, run } from "./db";
import { draftEmail, FOLLOW_UP } from "./email";
import { env } from "./env";
import { mailUrl, sendMail } from "./mail";
import type { Outreach, Player, Program, Team } from "./types";

const CAP = 20;
/** Real sending stays off. Test mode writes every message to outreach_log and never calls the mail service. */
export const outreachLive = () => /^(1|true|yes|on)$/i.test((env("OUTREACH_LIVE") ?? "").trim());

/** Nobody writes to a coach until the college list is approved, and for anyone under 18, until a parent or guardian approves too. */
export const mayWrite = (p: Pick<Player, "list_ok_at" | "adult" | "parent_ok_at">) => !!p.list_ok_at && !!(p.adult || p.parent_ok_at);
export const ASK_FIRST = "Approve the college list first. For athletes under 18, a parent or guardian has to approve before any email goes to a coach.";

const token = () => randomBytes(12).toString("base64url");
const today = () => new Date().toISOString().slice(0, 10);

export function optToken(email: string) {
  const had = one<{ token: string }>("SELECT token FROM outreach_optout WHERE email=?", email.toLowerCase());
  if (had) return had.token;
  const t = token();
  run("INSERT INTO outreach_optout (email,token) VALUES (?,?)", email.toLowerCase(), t);
  return t;
}

export function optedOut(email: string) {
  return !!one("SELECT email FROM outreach_optout WHERE email=? AND token LIKE 'done-%'", email.toLowerCase());
}

export function markOptOut(tok: string) {
  const row = one<{ email: string }>("SELECT email FROM outreach_optout WHERE token=?", tok);
  if (!row) return false;
  run("UPDATE outreach_optout SET token=? WHERE email=?", `done-${tok}`, row.email);
  run("UPDATE outreach SET status='Replied', replied_at=datetime('now') WHERE program_id IN (SELECT id FROM programs WHERE head_coach_email=? OR recruiting_coach_email=?)", row.email, row.email);
  return true;
}

function footer(p: Player, tok: string) {
  const base = mailUrl() ?? "";
  return `\n\n${p.name} sent this from Tapd. Reply to this email to write back.\nIf you don't want more notes from this athlete, opt out: ${base}/opt-out/${tok}`;
}

function sentToday(playerId: string) {
  return one<{ n: number }>("SELECT count(*) n FROM outreach_log WHERE player_id=? AND substr(created_at,1,10)=?", playerId, today())!.n;
}

async function deliver(row: { outreach_id: string; player_id: string; to: string; reply: string; subject: string; body: string; kind: string }) {
  run("INSERT INTO outreach_log (id,outreach_id,player_id,to_email,reply_to,subject,body,kind,test) VALUES (?,?,?,?,?,?,?,?,?)",
    newId(), row.outreach_id, row.player_id, row.to, row.reply, row.subject, row.body, row.kind, outreachLive() ? 0 : 1);
  if (outreachLive()) await sendMail(row.to, row.subject, `${row.body}\n\nReply-To: ${row.reply}`);
}

/** Sends the notes the owner has read and approved, and drafts the rest for them to read. Test mode only unless live sending is turned on, which this build leaves off. */
export async function sendApproved(playerId: string) {
  const p = one<Player>("SELECT * FROM players WHERE id=?", playerId);
  if (!p) throw new Error("Player not found.");
  if (!mayWrite(p)) throw new Error(ASK_FIRST);
  if (p.hidden_at) throw new Error("The recruiting page is off, so the film link wouldn't open. Put the page back up first.");
  if (!p.email) throw new Error("Add the athlete's email so coaches can reply.");
  const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
  const picks = all<{ program_id: string }>("SELECT program_id FROM match_picks WHERE player_id=? AND approved=1", playerId);
  let sent = 0, waiting = 0;
  for (const { program_id } of picks) {
    if (sentToday(playerId) >= CAP) break;
    const program = one<Program>("SELECT * FROM programs WHERE id=?", program_id);
    const to = program && contactOf(program)?.email;
    if (!program || !to || optedOut(to)) continue;
    let o = one<Outreach>("SELECT * FROM outreach WHERE player_id=? AND program_id=?", playerId, program_id);
    if (o?.status === "Replied" || o?.replied_at) continue;
    if (!o) {
      const film = `${mailUrl() ?? ""}/p/${p.slug}?from=${program.id}`;
      const top = all<{ type: string }>("SELECT type FROM tags WHERE player_id=? AND type<>'turnover' GROUP BY type ORDER BY count(*) DESC", p.id).map((t) => t.type);
      const draft = draftEmail(p, program, team.name, film, top);
      const id = newId();
      run("INSERT INTO outreach (id,player_id,program_id,subject,body,opt_token) VALUES (?,?,?,?,?,?)", id, p.id, program.id, draft.subject, draft.body, optToken(to));
      o = one<Outreach>("SELECT * FROM outreach WHERE id=?", id)!;
    }
    if (o.status !== "Matched") continue;
    if (!o.approved_at) { waiting++; continue; }
    const tok = o.opt_token || optToken(to);
    await deliver({ outreach_id: o.id, player_id: p.id, to, reply: p.email, subject: o.subject, body: o.body + footer(p, tok), kind: "first" });
    run("UPDATE outreach SET status='Sent', follow_at=datetime('now','+7 days'), opt_token=?, updated_at=datetime('now') WHERE id=?", tok, o.id);
    sent++;
  }
  return { sent, waiting, test: !outreachLive() };
}

let following: Promise<void> | null = null;

/** Follows up at about 7 and 14 days if the coach hasn't replied, then stops. One run at a time, and each note is sent once. */
export function runFollowups() {
  following ??= followDue().finally(() => { following = null; });
  return following;
}

async function followDue() {
  const due = all<Outreach & { follow_at: string }>("SELECT * FROM outreach WHERE status IN ('Sent','Viewed') AND follow_at IS NOT NULL AND follow_at<=datetime('now') AND replied_at IS NULL");
  for (const o of due) {
    const p = one<Player>("SELECT * FROM players WHERE id=?", o.player_id), program = one<Program>("SELECT * FROM programs WHERE id=?", o.program_id);
    const to = program && contactOf(program)?.email;
    // Permission can be taken back, and the page taken down, after the first note went out.
    if (!p || !mayWrite(p) || p.hidden_at || !o.approved_at || !to || optedOut(to) || sentToday(p.id) >= CAP) continue;
    const age = one<{ n: number }>("SELECT count(*) n FROM outreach_log WHERE outreach_id=? AND kind LIKE 'follow%'", o.id)!.n;
    if (age >= 2) { run("UPDATE outreach SET follow_at=NULL WHERE id=?", o.id); continue; }
    const kind = age ? "follow-14" : "follow-7";
    if (one("SELECT id FROM outreach_log WHERE outreach_id=? AND kind=?", o.id, kind)) continue;
    const body = `${o.body}\n\n${FOLLOW_UP}`;
    await deliver({ outreach_id: o.id, player_id: p.id, to, reply: p.email, subject: o.subject, body: body + footer(p, o.opt_token || optToken(to)), kind });
    run("UPDATE outreach SET follow_at=? WHERE id=?", age ? null : new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 19).replace("T", " "), o.id);
  }
}

export function markReplied(outreachId: string) {
  run("UPDATE outreach SET status='Replied', replied_at=datetime('now'), follow_at=NULL, updated_at=datetime('now') WHERE id=?", outreachId);
}
