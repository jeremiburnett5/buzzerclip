// Fills the app with a sample team, game, reels, college outreach and promo codes.
// Run: npm run seed            (does nothing if the demo is already there)
//      npm run seed -- --reset (rebuilds the demo team only; your own teams are untouched)
// Real footage: put public/demo/game.mp4 (wide) and, if you like, public/demo/social.mp4 (tall) in place first.
// Without them, a sample game is drawn.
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
const { createReel, pickTop, playerClips, queueReel } = await import("../src/lib/reels.ts");
const { draftEmail } = await import("../src/lib/email.ts");
const { matchPrograms, mixDivisions } = await import("../src/lib/match.ts");
const { defaultLook, playType } = await import("../src/lib/types.ts");
const { courtFilm } = await import("./court-film.mjs");

const BASE = (env("BASE_URL") || "http://localhost:3100").replace(/\/+$/, "");
if (!/^https?:\/\/[^\s/]+/.test(BASE)) { console.error(`TAPD_BASE_URL should look like https://tapd.example.com, not "${BASE}".`); process.exit(1); }
const TEAM = "demo-team", CODES = ["HILL3", "OKORO24", "WOLVES"];
if (one("SELECT id FROM teams WHERE id=?", TEAM)) {
  if (!process.argv.includes("--reset")) { console.log("The demo team is already here. To rebuild it: npm run seed -- --reset"); process.exit(0); }
  for (const g of all("SELECT id FROM games WHERE team_id=?", TEAM)) await removeMedia("games", g.id);
  for (const r of all("SELECT r.id FROM reels r JOIN players p ON p.id=r.player_id WHERE p.team_id=?", TEAM)) await removeMedia("reels", r.id);
  for (const p of all("SELECT id FROM players WHERE team_id=?", TEAM)) await removeMedia("photos", p.id);
  run("DELETE FROM teams WHERE id=?", TEAM);
  for (const c of CODES) run("DELETE FROM promo_codes WHERE code=? AND owner LIKE '%(sample)'", c);
}

// Name, jersey, position, grad year, height, GPA, city, state. All invented.
const ROSTER = [
  ["Maya Hill", 3, "PG", 2027, `5'9"`, 3.8, "Richmond", "VA"], ["Jalen Okoro", 24, "SF", 2027, `6'6"`, 3.2, "Norfolk", "VA"],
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

// Real footage to use in place of the drawn game. The tests point this at their own folder.
const FILM = path.resolve(env("DEMO_FILM") || "public/demo");
const film = (name) => { const f = path.join(FILM, name); return fs.existsSync(f) ? f : null; };
const realGame = film("game.mp4"), realSocial = film("social.mp4");

const player = new Map();
const game = newId(), LENGTH = 240, src = path.join(dirs.tmp, `seed-${game}`);

/** Fits real footage to the sample game: 720p, no stamps, repeated until it is long enough. Returns one pass's length. */
async function loadFootage(file) {
  const p = await probe(file), out = path.join(dirs.games, `${game}.mp4`);
  // Trimmed to whole frames, so every pass starts exactly where the tags expect.
  const pass = Math.min(LENGTH, Math.floor(p.duration * 30 - 1) / 30), once = path.join(src, "once.mp4");
  const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-g", "60"];
  await ffmpeg(["-i", file, ...(p.hasAudio ? [] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]), "-map", "0:v:0", "-map", p.hasAudio ? "0:a:0" : "1:a:0", "-t", String(pass),
    "-vf", "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,setsar=1,fps=30", "-af", "aresample=48000,apad", "-map_metadata", "-1", ...enc, "-c:a", "aac", "-ac", "2", "-movflags", "+faststart", once]);
  if (pass >= LENGTH) fs.renameSync(once, out);
  else await ffmpeg(["-stream_loop", "-1", "-i", once, "-t", String(LENGTH), "-vf", "fps=30", ...enc, "-c:a", "aac", "-movflags", "+faststart", out]);
  return pass;
}

/** When a play happens and what its clip covers. With repeated footage, a clip stays inside one pass so it never jumps mid-play. */
function place(t, { pre, post }, pass) {
  const whole = (at) => ({ t: at, start: Math.max(0, at - pre), end: Math.min(LENGTH, at + post) }), clip = whole(t);
  if (pass >= LENGTH) return clip;
  // A clip longer than the footage gets one full pass.
  if (pre + post + 0.2 > pass) { const n = Math.floor(t / pass); return { t, start: n * pass + 0.05, end: Math.min(LENGTH, (n + 1) * pass - 0.05) }; }
  const seam = Math.ceil(clip.start / pass + 1e-6) * pass;
  if (clip.end <= seam) return clip;
  const later = seam + pre + 0.1, sooner = seam - post - 0.1;
  return whole(later + post > LENGTH || t - sooner <= later - t ? sooner : later);
}

/** The social reel's clips, taken from the tall footage one after another. */
function tallClips(id, file, { duration, hasAudio }) {
  let at = 0;
  return pickTop(playerClips(id), "social").map((c) => {
    const len = Math.min(c.end - c.start, duration);
    if (at + len > duration) at = 0;
    const start = at; at += len;
    return { ...c, file: path.relative(dirs.games, file), has_audio: hasAudio ? 1 : 0, start, end: start + len };
  });
}

async function drawGame() {
  fs.copyFileSync("assets/fonts/barlow-condensed-700.ttf", path.join(src, "f.ttf"));
  const text = (t, size, x, y, extra = "") => `drawtext=fontfile=f.ttf:text='${t}':fontsize=${size}:fontcolor=white:x=${x}:y=${y}${extra}`;
  const box = (x, w, color) => `drawbox=x=${x}:y=36:w=${w}:h=46:color=${color}:t=fill`;
  const vf = [box(48, 164, "0x7c3aed"), box(212, 184, "0x18181b"), text("WOLVES  58", 32, 64, 46), text("CENTRAL  54", 32, 230, 46), text("SAMPLE FILM", 24, "w-text_w-48", 48, ":alpha=0.55")].join(",");
  await courtFilm({ out: "out.mp4", seconds: LENGTH, plays: PLAYS, us: [3, 24, 11, 32, 21], them: [1, 4, 12, 15, 33], font: { name: "f.ttf", dir: src },
    overlay: ["-f", "lavfi", "-i", `anoisesrc=color=brown:amplitude=0.05:d=${LENGTH}`, "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-g", "60", "-c:a", "aac", "-ac", "2", "-shortest", "-movflags", "+faststart"] });
  fs.renameSync(path.join(src, "out.mp4"), path.join(dirs.games, `${game}.mp4`));
}

try {
  fs.mkdirSync(src, { recursive: true });
  console.log(realGame ? "Using the real footage in game.mp4" : "Drawing a sample game");
  const pass = realGame ? await loadFootage(realGame) : LENGTH;
  if (!realGame) await drawGame();
  await ffmpeg(["-ss", "29.6", "-i", path.join(dirs.games, `${game}.mp4`), "-frames:v", "1", "-update", "1", "-vf", "scale=1280:-2", path.join(dirs.games, `${game}.jpg`)]);
  const { duration } = await probe(path.join(dirs.games, `${game}.mp4`));

  run("INSERT INTO teams (id,name,sport,season) VALUES (?,?,?,?)", TEAM, "Westside Wolves (Demo)", "Basketball", "2026-27 Club");
  for (const [name, jersey, position, grad_year, height, gpa, city, state] of ROSTER)
    player.set(jersey, addPlayer(TEAM, readPlayer({ name, jersey: String(jersey), position, grad_year, height, gpa, city, state, squad: "women",
      // 555-01xx numbers and example.com addresses can never belong to a real person.
      email: `${name.toLowerCase().replace(" ", ".")}@example.com`, phone: `(804) 555-01${String(jersey).padStart(2, "0")}`,
      ...(jersey === 3 && { instagram: "tapd_sample_player", tiktok: "tapd_sample_player" }),
      hs_coach: "Coach Dana Whitlock (sample)", hs_coach_contact: "d.whitlock@example.com", aau_coach: "Coach Ray Santos (sample)", aau_coach_contact: "(804) 555-0190",
      bio: name === "Maya Hill" ? "Two-year starter at point guard. Plays AAU in the summer and keeps a 3.8 in honors classes. (Sample player.)" : "" })));
  run("UPDATE players SET slug='maya-hill' WHERE id=?", player.get(3));
  // A stock photo stands in for the sample player. Crop to head and shoulders.
  await ffmpeg(["-i", "public/images/athletes/teen-girl-holding-basketball-1280.webp", "-frames:v", "1", "-update", "1", "-map_metadata", "-1", "-vf", "crop=700:700:560:90", "-q:v", "2", path.join(dirs.photos, `${player.get(3)}.jpg`)]);
  run("UPDATE players SET photo=? WHERE id=?", Date.now(), player.get(3));
  run(`INSERT INTO games (id,team_id,title,game_date,source,status,file,duration,width,height,has_audio) VALUES (?,?,?,?,'upload','ready',?,?,1280,720,1)`,
    game, TEAM, "vs. Central High", "2026-12-12", `${game}.mp4`, duration);
  for (const [when, jersey, type, star] of PLAYS) {
    const { t, start, end } = place(when, playType(type), pass);
    run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,starred) VALUES (?,?,?,?,?,?,?,?)", newId(), game, player.get(jersey), type, t, start, Math.min(duration, end), star ? 1 : 0);
  }

  console.log("Cutting reels");
  const marcus = player.get(3), jalen = player.get(24);
  const reels = [...player.values()].filter((id) => one("SELECT id FROM tags WHERE player_id=? AND type<>'turnover'", id)).map((id) => createReel(id, "coach"));
  // The same starting choices as the Reel Builder: 9:16 gets a beat, 16:9 keeps clean game audio.
  const look = { ...defaultLook("social"), music: { track: "tip-off", volume: 80, game: "low" } };
  reels.push(realSocial ? queueReel(marcus, "social", tallClips(marcus, realSocial, await probe(realSocial)), look) : createReel(marcus, "social", undefined, look));
  for (;;) {
    const rows = reels.map((id) => one("SELECT status, error FROM reels WHERE id=?", id));
    const bad = rows.find((r) => r.status === "failed");
    if (bad) throw new Error(bad.error);
    if (rows.every((r) => r.status === "ready")) break;
    await new Promise((r) => setTimeout(r, 200));
  }

  for (const [id, statuses] of [[marcus, ["Replied", "Viewed", "Viewed", "Sent", "Matched"]], [jalen, ["Sent", "Matched"]]]) {
    const p = one("SELECT * FROM players WHERE id=?", id), top = mixDivisions(matchPrograms(p, all("SELECT * FROM programs")));
    statuses.forEach((status, i) => {
      const oid = newId(), { subject, body } = draftEmail(p, top[i].program, "Westside Wolves", `${BASE}/p/${p.slug}?from=${top[i].program.id}`, ["three", "finish"]);
      run("INSERT INTO outreach (id,player_id,program_id,status,subject,body) VALUES (?,?,?,?,?,?)", oid, id, top[i].program.id, status, subject, body);
    });
  }
  for (const [device, seconds, ago] of [["Computer", 38, "-3 hours"], ["Phone", 12, "-1 day"], ["Computer", 41, "-2 days"], ["Phone", 0, "-2 days"]])
    run("INSERT INTO views (id,player_id,device,watched,seconds,created_at) VALUES (?,?,?,?,?,datetime('now',?))", newId(), marcus, device, seconds ? 1 : 0, seconds, ago);
  for (const [code, owner, id, uses] of [[CODES[0], "Maya Hill (sample)", marcus, 4], [CODES[1], "Jalen Okoro (sample)", jalen, 2], [CODES[2], "Westside boosters (sample)", null, 0]]) {
    run("INSERT OR IGNORE INTO promo_codes (code,owner,player_id) VALUES (?,?,?)", code, owner, id);
    for (let i = 0; i < uses; i++) run("INSERT INTO ambassador_referrals (id,code,plan,amount,createdAt) VALUES (?,?,'first_game',700,datetime('now',?))", newId(), code, `-${i * 2 + 1} days`);
  }
  const { slug } = one("SELECT slug FROM players WHERE id=?", marcus);
  console.log(`\nDemo ready: ${ROSTER.length} players, ${PLAYS.length} plays, ${reels.length} reels, ${one("SELECT count(*) n FROM programs WHERE squad='men'").n} men's and ${one("SELECT count(*) n FROM programs WHERE squad='women'").n} women's programs.
Start the app with npm run dev, then open:
  ${BASE}/games/${game}
  ${BASE}/p/${slug}
  ${BASE}/outreach/${marcus}`);
} catch (e) {
  await removeMedia("games", game);
  if (player.has(3)) await removeMedia("photos", player.get(3));
  run("DELETE FROM teams WHERE id=?", TEAM);
  console.error("The demo could not be made:", e.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(src, { recursive: true, force: true });
}
