import "server-only";
import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { demo, env } from "./env";
import { PROGRAMS } from "./catalog";

export const DATA_DIR = path.resolve(/* turbopackIgnore: true */ env("DATA_DIR") || "data");
export const dirs = {
  games: path.join(DATA_DIR, "games"),
  reels: path.join(DATA_DIR, "reels"),
  live: path.join(DATA_DIR, "live"),
  photos: path.join(DATA_DIR, "photos"),
  songs: path.join(DATA_DIR, "songs"),
  tmp: path.join(DATA_DIR, "tmp"),
};

/** Deletes the video and poster belonging to a game or reel, or a player's photo or song. */
export async function removeMedia(kind: "games" | "reels" | "photos" | "songs", id: string) {
  for (const x of kind === "songs" ? ["m4a"] : ["mp4", "jpg"])
    await fs.promises.rm(path.join(/* turbopackIgnore: true */ dirs[kind], `${id}.${x}`), { force: true });
}

// Unguessable, since ids appear in links.
export const newId = () => randomBytes(9).toString("base64url").replace(/[-_]/g, "x");

/** Readable public link name. The random ending keeps a player's page from being guessed from their name. */
export function newSlug(name: string) {
  const base = name.normalize("NFD").replace(/[\u0300-\u036f'\u2019]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "");
  return `${base || "player"}-${[...randomBytes(6)].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("")}`;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, passwordHash TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('player','coach')),
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','first_game','athlete','team','program')),
  stripeCustomerId TEXT, stripeSubscriptionId TEXT, planExpiresAt TEXT, gameCredits INTEGER NOT NULL DEFAULT 0,
  referredByCode TEXT, createdAt TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expiresAt TEXT NOT NULL, createdAt TEXT NOT NULL DEFAULT (datetime('now')));
-- Links for choosing a new password. Only a hash is kept, and each works once.
CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, tokenHash TEXT NOT NULL UNIQUE,
  expiresAt TEXT NOT NULL, usedAt TEXT);
CREATE INDEX IF NOT EXISTS password_resets_user ON password_resets(userId);
-- One row per paid checkout, by Stripe's id, so nothing is handed over twice. Amounts are in cents.
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, plan TEXT NOT NULL, amount INTEGER NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS payments_user ON payments(userId);
CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, sport TEXT NOT NULL, season TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, jersey TEXT NOT NULL, position TEXT NOT NULL DEFAULT '', grad_year INTEGER,
  height TEXT NOT NULL DEFAULT '', gpa REAL, bio TEXT NOT NULL DEFAULT '', UNIQUE(team_id, jersey));
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  title TEXT NOT NULL, game_date TEXT NOT NULL DEFAULT '', source TEXT NOT NULL,
  status TEXT NOT NULL, step TEXT NOT NULL DEFAULT '', error TEXT, file TEXT,
  duration REAL NOT NULL DEFAULT 0, width INTEGER NOT NULL DEFAULT 0, height INTEGER NOT NULL DEFAULT 0,
  has_audio INTEGER NOT NULL DEFAULT 0, ai_status TEXT NOT NULL DEFAULT 'idle', ai_message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY, game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id TEXT REFERENCES players(id) ON DELETE SET NULL, type TEXT NOT NULL,
  t REAL NOT NULL, start REAL NOT NULL, end REAL NOT NULL, starred INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS tags_game ON tags(game_id, t);
CREATE INDEX IF NOT EXISTS tags_player ON tags(player_id);
CREATE TABLE IF NOT EXISTS segments (
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE, idx INTEGER NOT NULL,
  started REAL NOT NULL, file TEXT NOT NULL, PRIMARY KEY (game_id, idx));
CREATE TABLE IF NOT EXISTS reels (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued', progress REAL NOT NULL DEFAULT 0,
  error TEXT, file TEXT, duration REAL NOT NULL DEFAULT 0, clip_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now')));
-- Where each play sits inside a finished reel, so a coach can jump to it. Copied, since tags can change later.
CREATE TABLE IF NOT EXISTS reel_clips (
  reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE, idx INTEGER NOT NULL,
  type TEXT NOT NULL, title TEXT NOT NULL, t REAL NOT NULL, at REAL NOT NULL, PRIMARY KEY (reel_id, idx));
-- What it takes to pick a job up again after a restart. Rows go away when the job ends.
CREATE TABLE IF NOT EXISTS game_jobs (
  game_id TEXT PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE, link TEXT, tries INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS reel_jobs (
  reel_id TEXT PRIMARY KEY REFERENCES reels(id) ON DELETE CASCADE, spec TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
-- View-only links to a game's film room. Anyone with the token can watch until the owner resets it.
CREATE TABLE IF NOT EXISTS shares (
  game_id TEXT PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE, token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
-- The song a player last uploaded for their reels. The file is songs/<player id>.m4a.
CREATE TABLE IF NOT EXISTS songs (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE, title TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS waitlist (
  email TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS views (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  device TEXT NOT NULL DEFAULT '', watched INTEGER NOT NULL DEFAULT 0, seconds REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS programs (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, division TEXT NOT NULL, conference TEXT NOT NULL, state TEXT NOT NULL,
  region TEXT NOT NULL, tier TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS outreach (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Matched' CHECK (status IN ('Matched','Sent','Viewed','Replied')),
  subject TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(player_id, program_id));
CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY, owner TEXT NOT NULL, player_id TEXT REFERENCES players(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS ambassador_referrals (
  id TEXT PRIMARY KEY, code TEXT NOT NULL REFERENCES promo_codes(code) ON DELETE CASCADE,
  userId TEXT REFERENCES users(id) ON DELETE SET NULL, plan TEXT NOT NULL, amount INTEGER NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')));
`;

/** Brings a database made by an earlier version up to date. Safe to run every start. */
function migrate(d: Database.Database) {
  // No owner means the sample team, or something made before accounts existed. The latter stays, but only its public links open.
  for (const [table, col, def] of [["teams", "userId", "TEXT REFERENCES users(id) ON DELETE CASCADE"], ["promo_codes", "userId", "TEXT REFERENCES users(id) ON DELETE CASCADE"],
    // Set once a First-Game Pass is used on a game.
    ["games", "unlocked", "INTEGER NOT NULL DEFAULT 0"], ["payments", "refundedAt", "TEXT"],
    // Which checkout a code was used on, and whether it bought a full year.
    ["ambassador_referrals", "paymentId", "TEXT"], ["ambassador_referrals", "yearly", "INTEGER NOT NULL DEFAULT 0"]])
    if (!(d.pragma(`table_info(${table})`) as { name: string }[]).some((c) => c.name === col)) d.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  d.exec("CREATE INDEX IF NOT EXISTS teams_user ON teams(userId)");
  // Uses are now counted when someone pays. The old table counted new profiles, so only the demo's made-up uses move over.
  if (d.prepare("SELECT 1 FROM sqlite_master WHERE name='referrals'").get())
    d.exec(`INSERT OR IGNORE INTO ambassador_referrals (id,code,plan,amount,createdAt)
      SELECT r.id, r.code, 'first_game', r.price*100, r.created_at FROM referrals r JOIN promo_codes c ON c.code=r.code WHERE c.owner LIKE '%(sample)'`);
  const have = new Set((d.pragma("table_info(players)") as { name: string }[]).map((c) => c.name));
  for (const [col, def] of [["slug", "TEXT"], ["city", "TEXT NOT NULL DEFAULT ''"], ["state", "TEXT NOT NULL DEFAULT ''"], ["squad", "TEXT NOT NULL DEFAULT 'men'"],
    // When the photo was last changed, or 0 for none.
    ["photo", "INTEGER NOT NULL DEFAULT 0"],
    ...["email", "phone", "instagram", "tiktok", "hs_coach", "hs_coach_contact", "aau_coach", "aau_coach_contact"].map((c) => [c, "TEXT NOT NULL DEFAULT ''"])])
    if (!have.has(col)) d.exec(`ALTER TABLE players ADD COLUMN ${col} ${def}`);
  const set = d.prepare("UPDATE players SET slug=? WHERE id=?");
  for (const p of d.prepare("SELECT id, name FROM players WHERE slug IS NULL").all() as { id: string; name: string }[]) set.run(newSlug(p.name), p.id);
  d.exec("CREATE UNIQUE INDEX IF NOT EXISTS players_slug ON players(slug)");
  // "Score" was split into 3PT and Finish.
  d.exec("UPDATE tags SET type='finish' WHERE type='score'");
  const split = (d.pragma("table_info(programs)") as { name: string }[]).every((c) => c.name !== "squad");
  if (split) d.exec("ALTER TABLE programs ADD COLUMN squad TEXT NOT NULL DEFAULT 'men'");
  const cols = new Set((d.pragma("table_info(programs)") as { name: string }[]).map((c) => c.name));
  // Filled in by scripts/import-coaches.mjs, only from what a school publishes. Empty means nobody has confirmed it.
  for (const c of ["athletics_url", "team_url", "staff_url", "head_coach_name", "head_coach_title", "head_coach_email", "recruiting_coach_name", "recruiting_coach_title",
    "recruiting_coach_email", "questionnaire_url", "source_url", "last_verified_at", "last_checked_at"]) if (!cols.has(c)) d.exec(`ALTER TABLE programs ADD COLUMN ${c} TEXT`);
  // Earlier versions came with made-up coaches. Drop them, and take their names out of emails that haven't been sent.
  if (cols.has("coach_name")) {
    d.exec(`UPDATE outreach SET body=replace(body, x.coach_name||', I''m ', 'Coach, I''m ') FROM programs x WHERE x.id=outreach.program_id AND x.is_sample=1 AND outreach.status='Matched'`);
    for (const c of ["coach_name", "coach_email", "is_sample"]) d.exec(`ALTER TABLE programs DROP COLUMN ${c}`);
  }
  // The catalog can be corrected later. Contacts aren't part of it, so they stay as they are.
  const facts = ["name", "squad", "division", "conference", "state", "region", "tier", "athletics_url", "team_url", "staff_url"];
  const put = d.prepare(`INSERT INTO programs (id,${facts}) VALUES (@id,${facts.map((f) => "@" + f)}) ON CONFLICT(id) DO UPDATE SET ${facts.map((f) => `${f}=excluded.${f}`)}`);
  PROGRAMS.forEach((p) => put.run(p));
  // A team that turned out not to exist goes too, unless someone has already written to it.
  d.prepare("DELETE FROM programs WHERE id NOT IN (SELECT value FROM json_each(?)) AND id NOT IN (SELECT program_id FROM outreach)").run(JSON.stringify(PROGRAMS.map((p) => p.id)));
  // Emails started before the split move to the same school's women's team.
  if (split) d.exec(`UPDATE outreach SET program_id=program_id||'-women' WHERE player_id IN (SELECT id FROM players WHERE squad='women')
    AND program_id||'-women' IN (SELECT id FROM programs)`);
}

const g = globalThis as unknown as { __tapd?: Database.Database };

export function db() {
  if (g.__tapd) return g.__tapd;
  Object.values(dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));
  // Data from before the rename keeps its file name.
  const old = path.join(DATA_DIR, "buzzerclip.db");
  const d = new Database(fs.existsSync(old) ? old : path.join(DATA_DIR, "tapd.db"));
  d.pragma("journal_mode = WAL");
  d.pragma("foreign_keys = ON");
  d.exec(SCHEMA);
  d.transaction(() => migrate(d))();
  // The public demo (scripts/demo-server.mjs) must never change its data.
  if (demo()) d.pragma("query_only = ON");
  return (g.__tapd = d);
}

export const all = <T>(sql: string, ...p: unknown[]) => db().prepare(sql).all(...p) as T[];
export const one = <T>(sql: string, ...p: unknown[]) => db().prepare(sql).get(...p) as T | undefined;
export const run = (sql: string, ...p: unknown[]) => db().prepare(sql).run(...p);
