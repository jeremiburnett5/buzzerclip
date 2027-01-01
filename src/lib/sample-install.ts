import "server-only";
import fs from "node:fs";
import path from "node:path";
import { db, dirs } from "./db";
import { demo, env } from "./env";

// The sample team ships with the app in /sample, so the sample pages open on any server, even one that starts with an empty disk.
// Ids and links are fixed, so a shared sample link keeps working after a restart. scripts/build-sample.mjs makes the folder.

const TEAM = "demo-team";
/** Rows by table, in the order they have to be added. `ago` is how many seconds old a row should look. */
type Pack = { version: string; tables: [table: string, rows: (Record<string, unknown> & { ago?: Record<string, number> })[]][]; files: [kind: "games" | "reels" | "photos", name: string][] };

const from = (...p: string[]) => path.join(/* turbopackIgnore: true */ process.cwd(), "sample", ...p);
const g = globalThis as unknown as { __tapdSample?: boolean };
const site = () => (env("BASE_URL") || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");

/** Puts the sample team in place, or swaps an older one for it. Nobody's own teams are touched. Cheap once it's done. */
export function ensureSample(again = false) {
  if (g.__tapdSample && !again) return;
  const d = db(), pack = JSON.parse(fs.readFileSync(from("data.json"), "utf8")) as Pack, version = `${pack.version} ${site()}${demo() ? " demo" : ""}`;
  const locked = d.pragma("query_only", { simple: true });
  const have = d.prepare("SELECT value FROM settings WHERE key='sample'").get() as { value: string } | undefined;
  const there = !!d.prepare("SELECT 1 FROM teams WHERE id=?").get(TEAM);
  const missing = pack.files.filter(([kind, name]) => !fs.existsSync(path.join(/* turbopackIgnore: true */ dirs[kind], name)));
  if (again || !there || have?.value !== version || missing.length) {
    // The view-only demo locks its database, and this is the one thing it needs to add.
    d.pragma("query_only = OFF");
    try {
      const old = d.transaction(() => {
        const gone = ([["games", "SELECT id FROM games WHERE team_id=?"], ["photos", "SELECT id FROM players WHERE team_id=?"],
          ["reels", "SELECT r.id FROM reels r JOIN players p ON p.id=r.player_id WHERE p.team_id=?"]] as const).flatMap(([kind, sql]) => (d.prepare(sql).all(TEAM) as { id: string }[]).map((r) => [kind, r.id] as const));
        d.prepare("DELETE FROM teams WHERE id=?").run(TEAM);
        d.prepare("DELETE FROM promo_codes WHERE owner LIKE '%(sample)'").run();
        for (const [table, rows] of pack.tables) for (const { ago, ...row } of rows) {
          // The sample's $7 code works for anyone who types it, so it stays in the view-only demo, where nobody can pay.
          if (!demo() && (table === "promo_codes" || table === "ambassador_referrals")) continue;
          if (table === "outreach" && !d.prepare("SELECT 1 FROM programs WHERE id=?").get(row.program_id)) continue;
          if (typeof row.body === "string") row.body = row.body.replaceAll("http://localhost:3100", site());
          const cols = Object.keys(row), times = Object.entries(ago ?? {});
          d.prepare(`INSERT OR IGNORE INTO ${table} (${[...cols, ...times.map(([c]) => c)]}) VALUES (${[...cols.map(() => "?"), ...times.map(() => "datetime('now',?)")]})`).run(...Object.values(row), ...times.map(([, s]) => `-${s} seconds`));
        }
        d.prepare("INSERT INTO settings (key,value) VALUES ('sample',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(version);
        return gone;
      })();
      const keep = new Set(pack.files.map(([kind, name]) => `${kind}/${name}`));
      for (const [kind, id] of old) for (const x of ["mp4", "jpg"]) if (!keep.has(`${kind}/${id}.${x}`)) fs.rmSync(path.join(/* turbopackIgnore: true */ dirs[kind], `${id}.${x}`), { force: true });
      for (const [kind, name] of pack.files) {
        // Copied beside the old one first, so a page open right now never gets half a file.
        const to = path.join(/* turbopackIgnore: true */ dirs[kind], name), part = `${to}.part`;
        fs.copyFileSync(from(name), part); fs.renameSync(part, to);
      }
    } finally { if (locked) d.pragma("query_only = ON"); }
  }
  g.__tapdSample = true;
}

/** The same, for pages and startup: a broken sample must never take the site down. */
export function trySample() {
  try { ensureSample(); } catch (e) { console.warn("[sample] The sample team could not be added:", (e as Error).message); }
}
