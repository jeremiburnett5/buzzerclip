// Fills the app with a sample team, game, reels, college outreach and promo codes.
// Run: npm run seed            (does nothing if the demo is already there)
//      npm run seed -- --reset (rebuilds the demo team only; your own teams are untouched)
// Needs Node 22.18 or newer, which can load the app's TypeScript directly.
import { registerHooks } from "node:module";
import fs from "node:fs";
import path from "node:path";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) { console.error("The demo needs Node 22.18 or newer."); process.exit(1); }
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    return next(spec.startsWith("./") && !path.extname(spec) && ctx.parentURL?.includes("/src/lib/") ? `${spec}.ts` : spec, ctx);
  },
});
process.chdir(path.resolve(import.meta.dirname, ".."));

const { all, dirs, newId, one, removeMedia, run } = await import("../src/lib/db.ts");
const { env } = await import("../src/lib/env.ts");
const { ffmpeg, probe } = await import("../src/lib/ffmpeg.ts");
const { addPlayer, readPlayer } = await import("../src/lib/player-input.ts");
const { createReel } = await import("../src/lib/reels.ts");
const { draftEmail } = await import("../src/lib/email.ts");
const { matchPrograms } = await import("../src/lib/match.ts");
const { playType } = await import("../src/lib/types.ts");

const BASE = (env("BASE_URL") || "http://localhost:3100").replace(/\/+$/, "");
if (!/^https?:\/\/[^\s/]+/.test(BASE)) { console.error(`TAPD_BASE_URL should look like https://tapd.example.com, not "${BASE}".`); process.exit(1); }
const TEAM = "demo-team", CODES = ["HILL3", "OKORO24", "WOLVES"];
if (one("SELECT id FROM teams WHERE id=?", TEAM)) {
  if (!process.argv.includes("--reset")) { console.log("The demo team is already here. To rebuild it: npm run seed -- --reset"); process.exit(0); }
  for (const g of all("SELECT id FROM games WHERE team_id=?", TEAM)) await removeMedia("games", g.id);
  for (const r of all("SELECT r.id FROM reels r JOIN players p ON p.id=r.player_id WHERE p.team_id=?", TEAM)) await removeMedia("reels", r.id);
  run("DELETE FROM teams WHERE id=?", TEAM);
  for (const c of CODES) run("DELETE FROM promo_codes WHERE code=? AND owner LIKE '%(sample)'", c);
}

// Name, jersey, position, grad year, height, GPA, city, state. All invented.
const ROSTER = [
  ["Marcus Hill", 3, "PG", 2027, `6'2"`, 3.6, "Richmond", "VA"], ["Jalen Okoro", 24, "SF", 2027, `6'6"`, 3.2, "Norfolk", "VA"],
  ["Eli Navarro", 11, "SG", 2028, `6'3"`, 3.9, "Richmond", "VA"], ["Theo Brandt", 32, "C", 2027, `6'9"`, 3.4, "Hampton", "VA"],
  ["Devin Price", 5, "PG", 2028, `5'11"`, 3.1, "Petersburg", "VA"], ["Isaiah Cole", 21, "PF", 2027, `6'7"`, 2.8, "Newport News", "VA"],
  ["Sam Whitaker", 14, "SG", 2029, `6'1"`, 3.7, "Richmond", "VA"], ["Andre Fields", 0, "SF", 2028, `6'5"`, 3.0, "Chesapeake", "VA"],
  ["Noah Kim", 10, "PG", 2029, `5'10"`, 4.0, "Henrico", "VA"], ["Caleb Dunn", 44, "PF", 2028, `6'6"`, 2.9, "Suffolk", "VA"],
];
// Second, jersey, play, starred
const PLAYS = [
  [12, 3, "three", 1], [21, 24, "rebound"], [29, 3, "assist"], [30, 24, "finish", 1], [41, 32, "block", 1], [48, 11, "three"], [57, 5, "turnover"], [66, 21, "rebound"],
  [73, 3, "steal", 1], [77, 3, "finish"], [88, 14, "three"], [97, 0, "defense"], [105, 24, "big", 1], [116, 32, "finish"], [124, 11, "assist"], [125, 21, "finish"],
  [136, 10, "steal"], [140, 10, "assist"], [141, 0, "finish"], [152, 3, "three"], [161, 44, "rebound"], [169, 24, "steal"], [173, 24, "finish"], [183, 3, "turnover"],
  [192, 5, "three", 1], [201, 32, "rebound"], [209, 11, "three", 1], [218, 44, "block"], [226, 3, "big", 1], [233, 21, "defense"],
];

const player = new Map();
const game = newId(), LENGTH = 240, src = path.join(dirs.tmp, `seed-${game}`);

/** Draws moving jersey numbers on a court, so the demo needs no real footage. */
async function drawGame() {
  fs.mkdirSync(src, { recursive: true });
  fs.copyFileSync("assets/fonts/barlow-condensed-700.ttf", path.join(src, "f.ttf"));
  const line = "0x4a4a52", box = (x, y, w, h) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${line}:t=3`;
  const text = (s, size, x, y, extra = "") => `drawtext=fontfile=f.ttf:text='${s}':fontsize=${size}:fontcolor=white:x='${x}':y='${y}'${extra}`;
  // Play runs toward the right basket, then the left, every 12 seconds.
  const flow = (i, side) => `${640 + (side ? 40 : -40)}+300*sin(t*0.26)+${[150, 60, -30, 100, -110][i]}*cos(t*${0.31 + i * 0.07}+${i + side})`;
  const drift = (i, side) => `${[150, 250, 350, 450, 540][i]}+${50 + i * 6}*sin(t*${0.5 + i * 0.09}+${i * 1.7 + side * 2})`;
  const dots = [[3, 24, 11, 32, 21], [1, 4, 12, 15, 33]].flatMap((five, side) => five.map((n, i) =>
    text(n, 34, flow(i, side), drift(i, side), `:box=1:boxborderw=10:boxcolor=${side ? "0x3f3f46" : "0x7c3aed"}`)));
  const calls = PLAYS.map(([t, n, k]) => text(`${playType(k).label.toUpperCase()}  ${n}`, 46, "(w-text_w)/2", 640, `:enable='between(t,${t - 1.5},${t + 1.5})'`));
  const vf = [box(60, 80, 1160, 540), box(638, 80, 3, 540), box(60, 260, 210, 180), box(1010, 260, 210, 180), box(560, 270, 160, 160), ...dots,
    text("WOLVES  58     CENTRAL  54", 34, "60", 26), text("SAMPLE FILM", 34, "w-text_w-60", 26, ":alpha=0.6"), ...calls].join(",");
  await fs.promises.writeFile(path.join(src, "vf.txt"), vf);
  await ffmpeg(["-f", "lavfi", "-i", `color=c=0x141417:s=1280x720:r=30:d=${LENGTH}`, "-f", "lavfi", "-i", `anoisesrc=color=brown:amplitude=0.05:d=${LENGTH}`,
    "-/vf", "vf.txt", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-g", "60", "-c:a", "aac", "-ac", "2", "-movflags", "+faststart", "out.mp4"], { cwd: src });
  fs.renameSync(path.join(src, "out.mp4"), path.join(dirs.games, `${game}.mp4`));
  await ffmpeg(["-ss", "30", "-i", path.join(dirs.games, `${game}.mp4`), "-frames:v", "1", "-update", "1", "-vf", "scale=640:-2", path.join(dirs.games, `${game}.jpg`)]);
}

try {
  console.log("Drawing a sample game");
  await drawGame();
  const { duration } = await probe(path.join(dirs.games, `${game}.mp4`));

  run("INSERT INTO teams (id,name,sport,season) VALUES (?,?,?,?)", TEAM, "Westside Wolves (Demo)", "Basketball", "2026-27 Varsity");
  for (const [name, jersey, position, grad_year, height, gpa, city, state] of ROSTER)
    player.set(jersey, addPlayer(TEAM, readPlayer({ name, jersey: String(jersey), position, grad_year, height, gpa, city, state,
      bio: name === "Marcus Hill" ? "Two-year starter at point guard. Plays AAU in the summer and keeps a 3.6 in honors classes. (Sample player.)" : "" })));
  run(`INSERT INTO games (id,team_id,title,game_date,source,status,file,duration,width,height,has_audio) VALUES (?,?,?,?,'upload','ready',?,?,1280,720,1)`,
    game, TEAM, "vs. Central High", "2026-12-12", `${game}.mp4`, duration);
  for (const [t, jersey, type, star] of PLAYS) {
    const k = playType(type);
    run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,starred) VALUES (?,?,?,?,?,?,?,?)", newId(), game, player.get(jersey), type, t, Math.max(0, t - k.pre), Math.min(duration, t + k.post), star ? 1 : 0);
  }

  console.log("Cutting reels");
  const marcus = player.get(3), jalen = player.get(24);
  const reels = [...player.values()].filter((id) => one("SELECT id FROM tags WHERE player_id=? AND type<>'turnover'", id)).map((id) => createReel(id, "coach"));
  reels.push(createReel(marcus, "social"));
  for (;;) {
    const rows = reels.map((id) => one("SELECT status, error FROM reels WHERE id=?", id));
    const bad = rows.find((r) => r.status === "failed");
    if (bad) throw new Error(bad.error);
    if (rows.every((r) => r.status === "ready")) break;
    await new Promise((r) => setTimeout(r, 200));
  }

  for (const [id, statuses] of [[marcus, ["Replied", "Viewed", "Viewed", "Sent", "Matched"]], [jalen, ["Sent", "Matched"]]]) {
    const p = one("SELECT * FROM players WHERE id=?", id), top = matchPrograms(p, all("SELECT * FROM programs"));
    statuses.forEach((status, i) => {
      const oid = newId(), { subject, body } = draftEmail(p, top[i].program, "Westside Wolves", `${BASE}/p/${p.slug}?c=${oid}`, ["three", "finish"]);
      run("INSERT INTO outreach (id,player_id,program_id,status,subject,body) VALUES (?,?,?,?,?,?)", oid, id, top[i].program.id, status, subject, body);
    });
  }
  for (const [device, seconds, ago] of [["Computer", 38, "-3 hours"], ["Phone", 12, "-1 day"], ["Computer", 41, "-2 days"], ["Phone", 0, "-2 days"]])
    run("INSERT INTO views (id,player_id,device,watched,seconds,created_at) VALUES (?,?,?,?,?,datetime('now',?))", newId(), marcus, device, seconds ? 1 : 0, seconds, ago);
  for (const [code, owner, id, uses] of [[CODES[0], "Marcus Hill (sample)", marcus, 4], [CODES[1], "Jalen Okoro (sample)", jalen, 2], [CODES[2], "Westside boosters (sample)", null, 0]]) {
    run("INSERT OR IGNORE INTO promo_codes (code,owner,player_id) VALUES (?,?,?)", code, owner, id);
    for (let i = 0; i < uses; i++) run("INSERT INTO referrals (id,code,price,created_at) VALUES (?,?,7,datetime('now',?))", newId(), code, `-${i * 2 + 1} days`);
  }
  const { slug } = one("SELECT slug FROM players WHERE id=?", marcus);
  console.log(`\nDemo ready: ${ROSTER.length} players, ${PLAYS.length} plays, ${reels.length} reels, ${one("SELECT count(*) n FROM programs WHERE squad='men'").n} men's and ${one("SELECT count(*) n FROM programs WHERE squad='women'").n} women's programs.
Start the app with npm run dev, then open:
  ${BASE}/games/${game}
  ${BASE}/p/${slug}
  ${BASE}/outreach/${marcus}`);
} catch (e) {
  await removeMedia("games", game);
  run("DELETE FROM teams WHERE id=?", TEAM);
  console.error("The demo could not be made:", e.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(src, { recursive: true, force: true });
}
