import "server-only";
import Database from "better-sqlite3";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const DATA_DIR = path.resolve(/* turbopackIgnore: true */ process.env.BUZZERCLIP_DATA_DIR || "data");
export const dirs = {
  games: path.join(DATA_DIR, "games"),
  reels: path.join(DATA_DIR, "reels"),
  live: path.join(DATA_DIR, "live"),
  tmp: path.join(DATA_DIR, "tmp"),
};

/** Deletes the video and poster belonging to a game or reel. */
export async function removeMedia(kind: "games" | "reels", id: string) {
  for (const x of ["mp4", "jpg"])
    await fs.promises.rm(path.join(/* turbopackIgnore: true */ dirs[kind], `${id}.${x}`), { force: true });
}

// Unguessable ids: player ids double as the public share link.
export const newId = () => randomBytes(9).toString("base64url").replace(/[-_]/g, "x");

const SCHEMA = `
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
CREATE TABLE IF NOT EXISTS views (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  device TEXT NOT NULL DEFAULT '', watched INTEGER NOT NULL DEFAULT 0, seconds REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
`;

const g = globalThis as unknown as { __bcdb?: Database.Database };

export function db() {
  if (g.__bcdb) return g.__bcdb;
  Object.values(dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));
  const d = new Database(path.join(DATA_DIR, "buzzerclip.db"));
  d.pragma("journal_mode = WAL");
  d.pragma("foreign_keys = ON");
  d.exec(SCHEMA);
  // Jobs live in this process, so anything still "running" belongs to a server that stopped.
  const msg = "The server restarted while this was running. Try again.";
  d.prepare("UPDATE games SET status='failed', error=? WHERE status='processing'").run(msg);
  d.prepare("UPDATE games SET ai_status='failed', ai_message=? WHERE ai_status='running'").run(msg);
  d.prepare("UPDATE reels SET status='failed', error=? WHERE status IN ('queued','rendering')").run(msg);
  return (g.__bcdb = d);
}

export const all = <T>(sql: string, ...p: unknown[]) => db().prepare(sql).all(...p) as T[];
export const one = <T>(sql: string, ...p: unknown[]) => db().prepare(sql).get(...p) as T | undefined;
export const run = (sql: string, ...p: unknown[]) => db().prepare(sql).run(...p);
