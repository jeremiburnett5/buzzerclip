import "server-only";
import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { demo, env } from "./env";
import { PROGRAMS } from "./catalog";

/** The app folder can be read-only on a host. Keep the database somewhere the server can write. */
function openDataDir() {
  const wanted = path.resolve(/* turbopackIgnore: true */ env("DATA_DIR") || "data");
  try {
    fs.mkdirSync(wanted, { recursive: true });
    const probe = path.join(wanted, ".write-check");
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return wanted;
  } catch {
    const fallback = path.join(os.tmpdir(), "tapd-data");
    fs.mkdirSync(fallback, { recursive: true });
    process.env.TAPD_DATA_DIR = fallback;
    console.warn(`[data] ${wanted} is not writable, using ${fallback}`);
    return fallback;
  }
}

export const DATA_DIR = openDataDir();
export const dirs = {
  games: path.join(DATA_DIR, "games"),
  reels: path.join(DATA_DIR, "reels"),
  live: path.join(DATA_DIR, "live"),
  photos: path.join(DATA_DIR, "photos"),
  songs: path.join(DATA_DIR, "songs"),
  albums: path.join(DATA_DIR, "albums"),
  tmp: path.join(DATA_DIR, "tmp"),
};

/** Deletes the video and poster belonging to a game, reel or album export, or a player's photo or song. */
export async function removeMedia(kind: "games" | "reels" | "photos" | "songs" | "albums", id: string) {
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
-- Small facts the app keeps about itself, like which version of the sample team is in place.
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Messages from the contact form. Only the site's owner can read them.
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, who TEXT NOT NULL, message TEXT NOT NULL, source TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS waitlist (
  email TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')));
-- Sports people are waiting for. typed is 1 for a sport they wrote in themselves, where the email can be empty.
CREATE TABLE IF NOT EXISTS early_access (
  id TEXT PRIMARY KEY, email TEXT NOT NULL DEFAULT '', sport TEXT NOT NULL, side TEXT NOT NULL DEFAULT '', who TEXT NOT NULL DEFAULT '',
  typed INTEGER NOT NULL DEFAULT 0, utm TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE UNIQUE INDEX IF NOT EXISTS early_access_once ON early_access(email, sport, side) WHERE email<>'';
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
-- Automatic clipping. One row per game it has ever run on. No link to the game, so deleting one doesn't hand back the month's allowance.
CREATE TABLE IF NOT EXISTS ai_runs (
  game_id TEXT PRIMARY KEY, userId TEXT REFERENCES users(id) ON DELETE CASCADE, month TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'scan', tries INTEGER NOT NULL DEFAULT 0, seconds REAL NOT NULL DEFAULT 0, stopped TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS ai_runs_user ON ai_runs(userId, month);
-- Each stretch of film to scan and each play to check, so a restart carries on from the last one that finished.
CREATE TABLE IF NOT EXISTS ai_jobs (
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE, stage TEXT NOT NULL, idx INTEGER NOT NULL,
  start REAL NOT NULL, end REAL NOT NULL, ref TEXT, status TEXT NOT NULL DEFAULT 'todo', tries INTEGER NOT NULL DEFAULT 0, result TEXT,
  PRIMARY KEY (game_id, stage, idx));
-- What every model call cost, in dollars. A call in progress holds its highest possible cost until the real one is known.
CREATE TABLE IF NOT EXISTS ai_usage (
  id TEXT PRIMARY KEY, game_id TEXT NOT NULL, userId TEXT, stage TEXT NOT NULL, model TEXT NOT NULL,
  input INTEGER NOT NULL DEFAULT 0, output INTEGER NOT NULL DEFAULT 0, cache_read INTEGER NOT NULL DEFAULT 0, cache_write INTEGER NOT NULL DEFAULT 0,
  usd REAL NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS ai_usage_game ON ai_usage(game_id);
CREATE INDEX IF NOT EXISTS ai_usage_user ON ai_usage(userId, created_at);
-- Requests sent through Anthropic's half-price batches, and their answers. A batch has no link to its game, so it can still be cleared away when the game is deleted.
CREATE TABLE IF NOT EXISTS ai_batches (id TEXT PRIMARY KEY, game_id TEXT NOT NULL, ended INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS ai_asks (
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE, key TEXT NOT NULL, batch_id TEXT NOT NULL, usage_id TEXT NOT NULL,
  stage TEXT NOT NULL, model TEXT NOT NULL, state TEXT NOT NULL, answer TEXT, PRIMARY KEY (game_id, key));
CREATE TABLE IF NOT EXISTS ai_candidates (
  id TEXT PRIMARY KEY, game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE, t REAL NOT NULL, type TEXT NOT NULL,
  confidence REAL NOT NULL, jersey TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', mine TEXT NOT NULL DEFAULT 'unsure',
  status TEXT NOT NULL DEFAULT 'found', player_id TEXT REFERENCES players(id) ON DELETE SET NULL, review TEXT NOT NULL DEFAULT '',
  built INTEGER NOT NULL DEFAULT 0, tag_id TEXT REFERENCES tags(id) ON DELETE SET NULL,
  loc_t REAL, loc_x REAL, loc_y REAL, loc_conf REAL NOT NULL DEFAULT 0, spot_by TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS ai_candidates_game ON ai_candidates(game_id, t);
-- Scouting. Opponents and their players are kept apart from the coach's own roster, and never get a public page.
CREATE TABLE IF NOT EXISTS opponents (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, color TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS opponents_user ON opponents(userId);
CREATE TABLE IF NOT EXISTS opponent_players (
  opponent_id TEXT NOT NULL REFERENCES opponents(id) ON DELETE CASCADE, jersey TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY (opponent_id, jersey));
-- labels is a JSON list. edited stops a later AI check from undoing the coach's changes.
CREATE TABLE IF NOT EXISTS scout_clips (
  id TEXT PRIMARY KEY, opponent_id TEXT NOT NULL REFERENCES opponents(id) ON DELETE CASCADE, game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  t REAL NOT NULL, start REAL NOT NULL, end REAL NOT NULL, labels TEXT NOT NULL, shot TEXT NOT NULL DEFAULT '', turnover TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL DEFAULT '', jersey TEXT NOT NULL DEFAULT '', confidence REAL NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '',
  private_note TEXT NOT NULL DEFAULT '', starred INTEGER NOT NULL DEFAULT 0, unsure INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
  edited INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'ai', tag_id TEXT REFERENCES tags(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS scout_clips_opponent ON scout_clips(opponent_id);
CREATE INDEX IF NOT EXISTS scout_clips_game ON scout_clips(game_id);
CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY, opponent_id TEXT NOT NULL REFERENCES opponents(id) ON DELETE CASCADE, name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS album_clips (
  album_id TEXT NOT NULL REFERENCES albums(id) ON DELETE CASCADE, clip_id TEXT NOT NULL REFERENCES scout_clips(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL, PRIMARY KEY (album_id, clip_id));
-- Videos made from an album. spec is what it takes to start again after a restart, and is emptied once the work ends.
-- Cost of finding plays in one game, by lane. Never shown to a customer.
CREATE TABLE IF NOT EXISTS game_costs (
  game_id TEXT PRIMARY KEY, lane TEXT NOT NULL, usd REAL NOT NULL DEFAULT 0, seconds REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
-- The 20-50 programs offered to an athlete. Nothing sends until the list is approved.
CREATE TABLE IF NOT EXISTS match_picks (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE, program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  score INTEGER NOT NULL, approved INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player_id, program_id));
-- Test-mode outreach. Real sending stays off unless TAPD_OUTREACH_LIVE is on, which this build never sets.
CREATE TABLE IF NOT EXISTS outreach_log (
  id TEXT PRIMARY KEY, outreach_id TEXT NOT NULL, player_id TEXT NOT NULL, to_email TEXT NOT NULL, reply_to TEXT NOT NULL,
  subject TEXT NOT NULL, body TEXT NOT NULL, kind TEXT NOT NULL, test INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS outreach_optout (
  email TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS album_exports (
  id TEXT PRIMARY KEY, opponent_id TEXT NOT NULL REFERENCES opponents(id) ON DELETE CASCADE, title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued', progress REAL NOT NULL DEFAULT 0, error TEXT, file TEXT, duration REAL NOT NULL DEFAULT 0,
  clip_count INTEGER NOT NULL DEFAULT 0, spec TEXT, tries INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now')));
`;

/** Brings a database made by an earlier version up to date. Safe to run every start. */
function migrate(d: Database.Database) {
  // No owner means the sample team, or something made before accounts existed. The latter stays, but only its public links open.
  for (const [table, col, def] of [["teams", "userId", "TEXT REFERENCES users(id) ON DELETE CASCADE"], ["promo_codes", "userId", "TEXT REFERENCES users(id) ON DELETE CASCADE"],
    // Set once a First-Game Pass is used on a game.
    ["games", "unlocked", "INTEGER NOT NULL DEFAULT 0"],
    // The ad or link that brought someone, as JSON.
    ["users", "utm", "TEXT NOT NULL DEFAULT ''"], ["users", "reviewAt", "TEXT"], ["payments", "refundedAt", "TEXT"],
    // Which checkout a code was used on, and whether it bought a full year.
    ["ambassador_referrals", "paymentId", "TEXT"], ["ambassador_referrals", "yearly", "INTEGER NOT NULL DEFAULT 0"],
    // Who automatic clipping looks for, and the opponent when the film is for scouting.
    ["games", "clip_mode", "TEXT NOT NULL DEFAULT ''"], ["games", "target_jersey", "TEXT NOT NULL DEFAULT ''"], ["games", "target_color", "TEXT NOT NULL DEFAULT ''"],
    // "fast", "hour", "night" or empty for whatever the plan's default is.
    ["games", "clip_speed", "TEXT NOT NULL DEFAULT ''"],
    // A highlight the athlete already had. It skips clipping and goes on the reel and recruiting page.
    ["games", "highlight_player_id", "TEXT REFERENCES players(id) ON DELETE SET NULL"],
    // What the scoreboard did for a play, and where its player was, as JSON for the closer look.
    ["ai_candidates", "known", "TEXT NOT NULL DEFAULT ''"], ["scout_clips", "known", "TEXT NOT NULL DEFAULT ''"],
    ["games", "opponent_id", "TEXT REFERENCES opponents(id) ON DELETE SET NULL"],
    // Which uploaded highlight a coach reel was copied from, so the same film isn't added twice.
    ["reels", "game_id", "TEXT"],
    // The moment a clip freezes on a player, and where they are.
    ["scout_clips", "points", "TEXT NOT NULL DEFAULT ''"], ["tags", "spot_t", "REAL"], ["tags", "spot_x", "REAL"], ["tags", "spot_y", "REAL"], ["tags", "spot_by", "TEXT NOT NULL DEFAULT ''"]])
    if (!(d.pragma(`table_info(${table})`) as { name: string }[]).some((c) => c.name === col)) d.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  d.exec("CREATE INDEX IF NOT EXISTS teams_user ON teams(userId); CREATE INDEX IF NOT EXISTS games_opponent ON games(opponent_id)");
  for (const [col, def] of [["follow_at", "TEXT"], ["opt_token", "TEXT"], ["replied_at", "TEXT"], ["lane", "TEXT NOT NULL DEFAULT ''"],
    // When the owner read this email and said it can go. Changing the words clears it.
    ["approved_at", "TEXT"]])
    if (!(d.pragma("table_info(outreach)") as { name: string }[]).some((c) => c.name === col)) d.exec(`ALTER TABLE outreach ADD COLUMN ${col} ${def}`);
  // Uses are now counted when someone pays. The old table counted new profiles, so only the demo's made-up uses move over.
  if (d.prepare("SELECT 1 FROM sqlite_master WHERE name='referrals'").get())
    d.exec(`INSERT OR IGNORE INTO ambassador_referrals (id,code,plan,amount,createdAt)
      SELECT r.id, r.code, 'first_game', r.price*100, r.created_at FROM referrals r JOIN promo_codes c ON c.code=r.code WHERE c.owner LIKE '%(sample)'`);
  const have = new Set((d.pragma("table_info(players)") as { name: string }[]).map((c) => c.name));
  for (const [col, def] of [["slug", "TEXT"], ["city", "TEXT NOT NULL DEFAULT ''"], ["state", "TEXT NOT NULL DEFAULT ''"], ["squad", "TEXT NOT NULL DEFAULT 'men'"],
    // When the photo was last changed, or 0 for none.
    ["photo", "INTEGER NOT NULL DEFAULT 0"],
    ...["email", "phone", "instagram", "tiktok", "hs_coach", "hs_coach_contact", "aau_coach", "aau_coach_contact", "parent_email"].map((c) => [c, "TEXT NOT NULL DEFAULT ''"]),
    ["adult", "INTEGER NOT NULL DEFAULT 0"], ["parent_ok_at", "TEXT"], ["list_ok_at", "TEXT"],
    // Set when the owner takes the recruiting page down.
    ["hidden_at", "TEXT"]])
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
