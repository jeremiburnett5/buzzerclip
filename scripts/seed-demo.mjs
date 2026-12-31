// Fills the app with a sample team, game, reels, college outreach and promo codes.
// Run: npm run seed            (does nothing if the demo is already there)
//      npm run seed -- --reset (rebuilds the demo team only; your own teams are untouched)
// Stock film: put the numbered Pexels clips in public/demo/film (01.mp4 and so on; see THIRD_PARTY.md). It is used first.
// Your own footage: put public/demo/game.mp4 (wide) and, if you like, public/demo/social.mp4 (tall) in place first.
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
const { FILM, FILM_LENGTH, inFilm } = await import("../src/lib/sample-film.ts");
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
  ["Maya Hill", 3, "PG", 2027, `5'9"`, 3.8, "Richmond", "VA", "women"], ["Jalen Okoro", 24, "SF", 2027, `6'6"`, 3.2, "Norfolk", "VA"],
  ["Eli Navarro", 95, "SG", 2028, `6'3"`, 3.9, "Richmond", "VA"], ["Theo Brandt", 32, "C", 2027, `6'9"`, 3.4, "Hampton", "VA"],
  ["Devin Price", 1, "PG", 2028, `5'11"`, 3.1, "Petersburg", "VA"], ["Kayla Cole", 7, "PF", 2027, `6'0"`, 2.8, "Newport News", "VA", "women"],
  ["Sam Whitaker", 14, "SG", 2029, `6'1"`, 3.7, "Richmond", "VA"], ["Nia Fields", 4, "SF", 2028, `5'10"`, 3.0, "Chesapeake", "VA", "women"],
  ["Ava Kim", 5, "PG", 2029, `5'6"`, 4.0, "Henrico", "VA", "women"], ["Tess Dunn", 67, "PF", 2028, `5'11"`, 2.9, "Suffolk", "VA", "women"],
];
// For the drawn game: second, jersey, play, starred
const PLAYS = [
  [12, 3, "three", 1], [21, 24, "rebound"], [29, 3, "assist"], [30, 24, "finish", 1], [41, 32, "block", 1], [48, 95, "three"], [57, 1, "turnover"], [66, 7, "rebound"],
  [73, 3, "steal", 1], [77, 3, "finish"], [88, 14, "three"], [97, 4, "defense"], [105, 24, "big", 1], [116, 32, "finish"], [124, 95, "assist"], [125, 7, "finish"],
  [136, 5, "steal"], [140, 5, "assist"], [141, 4, "finish"], [152, 3, "three"], [161, 67, "rebound"], [169, 24, "steal"], [173, 24, "finish"], [183, 3, "turnover"],
  [192, 1, "three", 1], [201, 32, "rebound"], [209, 95, "three", 1], [218, 67, "block"], [226, 3, "big", 1], [233, 7, "defense"],
];

// For the stock film: clip, second in that clip, jersey, play, start, end, starred. Matched by eye, using the numbers you can read on screen.
const SHOWN = [
  ["01", 1.1, 95, "defense", 0, 3.4], ["01", 7, 32, "defense", 5.4, 8.2, 1], ["01", 8.7, 1, "defense", 7.4, 10.4], ["02", 9.6, 14, "defense", 7.6, 11.4],
  ["05", 6.6, 7, "assist", 5, 8.4, 1], ["05", 8.2, 5, "defense", 6.8, 11], ["06", 1.2, 67, "assist", 0, 2.6], ["06", 2.9, 3, "finish", 0.8, 4, 1],
  ["07", 1.6, 4, "defense", 0.2, 2.8], ["07", 4.2, 3, "defense", 3.4, 6.4], ["08", 28.6, 24, "steal", 26.6, 31, 1],
];
/** The sample player's own highlights, from the indoor clips: file, start, end, the play's moment, play, how far across to cut the tall picture. */
const HIGHLIGHTS = [
  ["10", 1.2, 2.9, 2, "big", "560"], ["12", 3.2, 9.4, 7.4, "finish", "if(lt(T,5.2),1350,if(lt(T,7),1350-(T-5.2)/1.8*550,800-min(T-7,1)*85))"], ["09", 1.1, 3.5, 2.3, "rebound", "780"],
  ["11", 2.2, 7, 6.2, "finish", "if(lt(T,5),540,540-min((T-5)/1.2,1)*180)"], ["12", 14.4, 20.4, 17, "big", "if(lt(T,17),700,700+min((T-17)/2,1)*150)"],
];

// Real footage to use in place of the drawn game. The tests point this at their own folder.
const FOLDER = path.resolve(env("DEMO_FILM") || "public/demo");
const film = (name) => { const f = path.join(FOLDER, name); return fs.existsSync(f) ? f : null; };
const stock = [...FILM, ...HIGHLIGHTS].every(([n]) => film(`film/${n}.mp4`));
const realGame = !stock && film("game.mp4"), realSocial = !stock && film("social.mp4");

const player = new Map();
const game = newId(), LENGTH = stock ? FILM_LENGTH : 240, src = path.join(dirs.tmp, `seed-${game}`);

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

const ENC = ["-c:v", "libx264", "-preset", "slow", "-pix_fmt", "yuv420p", "-g", "60"];
/** The clips come from different cameras. One color setup keeps a reel from switching partway through, which some players handle badly. */
const COLOR = "scale=out_color_matrix=bt709:out_range=tv,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,format=yuv420p,setsar=1";
/** Joins the stock clips into one silent 720p game. */
async function joinStock() {
  const parts = FILM.map(([, from, len], i) => `[${i}:v]trim=${from}:${from + len},setpts=PTS-STARTPTS,fps=30,scale=1280:720,${COLOR}[v${i}]`).join(";");
  await ffmpeg([...FILM.flatMap(([n]) => ["-i", film(`film/${n}.mp4`)]), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
    "-filter_complex", `${parts};${FILM.map((_, i) => `[v${i}]`).join("")}concat=n=${FILM.length}:v=1[v]`, "-map", "[v]", "-map", `${FILM.length}:a`, "-t", String(LENGTH), "-map_metadata", "-1",
    ...ENC, "-crf", "24", "-c:a", "aac", "-movflags", "+faststart", path.join(dirs.games, `${game}.mp4`)]);
}

/** Cuts the sample player's highlights, tall for the social reel or wide for the coach reel. The arena in clips 09 and 10 has a betting board, so the wide reel skips them and the tall cut frames it out or paints it over. */
async function highlights(id, tall) {
  const base = playerClips(id).find((c) => c.type === "finish"), out = [];
  for (const [i, [n, start, end, t, type, x]] of HIGHLIGHTS.entries()) {
    if (!tall && ["09", "10"].includes(n)) continue;
    const to = path.join(src, `${tall ? "tall" : "wide"}-${i}.mp4`), T = x.replaceAll("T", `(t+${start})`);
    const lit = "if(gt(b(X,Y),150)*gt(b(X,Y),r(X,Y)-12)+gt(r(X,Y),150)*lt(g(X,Y),70),255,0)";
    const hide = n === "10" ? `split[a][b];[b]crop=1920:150:0:693,format=gbrp,geq=r='${lit}':g='${lit}':b='${lit}',format=gray,dilation,dilation,dilation,dilation,boxblur=2:1[m];color=0x3a3436:s=1920x150:r=30[c];[c][m]alphamerge[p];[a][p]overlay=0:693:shortest=1,` : "";
    await ffmpeg(["-ss", String(start), "-t", String(end - start), "-i", film(`film/${n}.mp4`), "-filter_complex",
      `[0:v]fps=30,${hide}${tall ? `crop=w='trunc(ih*9/32)*2':h=ih:x='${T}':y=0,scale=1080:1920:flags=lanczos` : "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720"},${COLOR}[v]`, "-map", "[v]", "-an", ...ENC, "-crf", "18", to]);
    out.push({ ...base, type, t: t - start, start: 0, end: end - start, file: path.relative(dirs.games, to), has_audio: 0, gw: tall ? 1080 : 1280, gh: tall ? 1920 : 720 });
  }
  return tall ? out : [...out, ...playerClips(id).filter((c) => c.type === "finish")];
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
  await courtFilm({ out: "out.mp4", seconds: LENGTH, plays: PLAYS, us: [3, 24, 95, 32, 7], them: [1, 4, 12, 15, 33], font: { name: "f.ttf", dir: src },
    overlay: ["-f", "lavfi", "-i", `anoisesrc=color=brown:amplitude=0.05:d=${LENGTH}`, "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-g", "60", "-c:a", "aac", "-ac", "2", "-shortest", "-movflags", "+faststart"] });
  fs.renameSync(path.join(src, "out.mp4"), path.join(dirs.games, `${game}.mp4`));
}

try {
  fs.mkdirSync(src, { recursive: true });
  console.log(stock ? "Using the stock film" : realGame ? "Using the real footage in game.mp4" : "Drawing a sample game");
  const pass = realGame ? await loadFootage(realGame) : LENGTH;
  if (stock) await joinStock(); else if (!realGame) await drawGame();
  await ffmpeg(["-ss", stock ? "6.6" : "29.6", "-i", path.join(dirs.games, `${game}.mp4`), "-frames:v", "1", "-update", "1", "-vf", "scale=1280:-2", path.join(dirs.games, `${game}.jpg`)]);
  const { duration } = await probe(path.join(dirs.games, `${game}.mp4`));

  run("INSERT INTO teams (id,name,sport,season) VALUES (?,?,?,?)", TEAM, "Westside Wolves (Demo)", "Basketball", "2026-27 Club");
  for (const [name, jersey, position, grad_year, height, gpa, city, state, squad] of ROSTER)
    player.set(jersey, addPlayer(TEAM, readPlayer({ name, jersey: String(jersey), position, grad_year, height, gpa, city, state, squad,
      // 555-01xx numbers and example.com addresses can never belong to a real person.
      email: `${name.toLowerCase().replace(" ", ".")}@example.com`, phone: `(804) 555-01${String(jersey).padStart(2, "0")}`,
      ...(jersey === 3 && { instagram: "tapd_sample_player", tiktok: "tapd_sample_player" }),
      hs_coach: "Coach Dana Whitlock (sample)", hs_coach_contact: "d.whitlock@example.com", aau_coach: "Coach Ray Santos (sample)", aau_coach_contact: "(804) 555-0190",
      bio: name === "Maya Hill" ? "Two-year starter at point guard. Plays AAU in the summer and keeps a 3.8 in honors classes. (Sample player.)" : "" })));
  // A stock photo stands in for the sample player.
  await ffmpeg(["-i", "public/images/athlete-portrait.jpg", "-frames:v", "1", "-update", "1", "-map_metadata", "-1", "-q:v", "2", path.join(dirs.photos, `${player.get(3)}.jpg`)]);
  run("UPDATE players SET photo=? WHERE id=?", Date.now(), player.get(3));
  run(`INSERT INTO games (id,team_id,title,game_date,source,status,file,duration,width,height,has_audio) VALUES (?,?,?,?,'upload','ready',?,?,1280,720,1)`,
    game, TEAM, "vs. Central High", "2026-12-12", `${game}.mp4`, duration);
  const plays = stock ? SHOWN.map(([c, t, jersey, type, start, end, star]) => [jersey, type, star, { t: inFilm(c, t), start: inFilm(c, start), end: inFilm(c, end) }])
    : PLAYS.map(([when, jersey, type, star]) => [jersey, type, star, place(when, playType(type), pass)]);
  for (const [jersey, type, star, { t, start, end }] of plays) {
    run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,starred) VALUES (?,?,?,?,?,?,?,?)", newId(), game, player.get(jersey), type, t, start, Math.min(duration, end), star ? 1 : 0);
  }

  console.log("Cutting reels");
  const maya = player.get(3), jalen = player.get(24);
  const reels = [...player.values()].filter((id) => one("SELECT id FROM tags WHERE player_id=? AND type<>'turnover'", id));
  for (const [i, id] of reels.entries()) reels[i] = stock && id === maya ? queueReel(id, "coach", await highlights(id, false)) : createReel(id, "coach");
  // The same starting choices as the Reel Builder: 9:16 gets a beat, 16:9 keeps clean game audio.
  const look = { ...defaultLook("social"), music: { track: "tip-off", volume: 80, game: "low" } };
  reels.push(stock ? queueReel(maya, "social", await highlights(maya, true), look) : realSocial ? queueReel(maya, "social", tallClips(maya, realSocial, await probe(realSocial)), look) : createReel(maya, "social", undefined, look));
  for (;;) {
    const rows = reels.map((id) => one("SELECT status, error FROM reels WHERE id=?", id));
    const bad = rows.find((r) => r.status === "failed");
    if (bad) throw new Error(bad.error);
    if (rows.every((r) => r.status === "ready")) break;
    await new Promise((r) => setTimeout(r, 200));
  }

  for (const [id, statuses] of [[maya, ["Replied", "Viewed", "Viewed", "Sent", "Matched"]], [jalen, ["Sent", "Matched"]]]) {
    const p = one("SELECT * FROM players WHERE id=?", id), top = mixDivisions(matchPrograms(p, all("SELECT * FROM programs")));
    statuses.forEach((status, i) => {
      const oid = newId(), { subject, body } = draftEmail(p, top[i].program, "Westside Wolves", `${BASE}/p/${p.slug}?from=${top[i].program.id}`, ["three", "finish"]);
      run("INSERT INTO outreach (id,player_id,program_id,status,subject,body) VALUES (?,?,?,?,?,?)", oid, id, top[i].program.id, status, subject, body);
    });
  }
  for (const [device, seconds, ago] of [["Computer", 38, "-3 hours"], ["Phone", 12, "-1 day"], ["Computer", 41, "-2 days"], ["Phone", 0, "-2 days"]])
    run("INSERT INTO views (id,player_id,device,watched,seconds,created_at) VALUES (?,?,?,?,?,datetime('now',?))", newId(), maya, device, seconds ? 1 : 0, seconds, ago);
  for (const [code, owner, id, uses] of [[CODES[0], "Maya Hill (sample)", maya, 4], [CODES[1], "Jalen Okoro (sample)", jalen, 2], [CODES[2], "Westside boosters (sample)", null, 0]]) {
    run("INSERT OR IGNORE INTO promo_codes (code,owner,player_id) VALUES (?,?,?)", code, owner, id);
    for (let i = 0; i < uses; i++) run("INSERT INTO ambassador_referrals (id,code,plan,amount,createdAt) VALUES (?,?,'first_game',700,datetime('now',?))", newId(), code, `-${i * 2 + 1} days`);
  }
  const { slug } = one("SELECT slug FROM players WHERE id=?", maya);
  console.log(`\nDemo ready: ${ROSTER.length} players, ${plays.length} plays, ${reels.length} reels, ${one("SELECT count(*) n FROM programs WHERE squad='men'").n} men's and ${one("SELECT count(*) n FROM programs WHERE squad='women'").n} women's programs.
Start the app with npm run dev, then open:
  ${BASE}/games/${game}
  ${BASE}/p/${slug}
  ${BASE}/outreach/${maya}`);
} catch (e) {
  await removeMedia("games", game);
  if (player.has(3)) await removeMedia("photos", player.get(3));
  run("DELETE FROM teams WHERE id=?", TEAM);
  console.error("The demo could not be made:", e.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(src, { recursive: true, force: true });
}
