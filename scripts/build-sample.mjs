// Makes the sample team that ships with the app, in /sample: one game, one athlete's reels, outreach and a promo code.
// Needs FFmpeg and the stock clips listed in sample/CREDITS.md, saved as public/demo/film/<clip>.mp4.
// Run: npm run sample:build
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";

// Built in a folder of its own, so your real data is never opened.
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "tapd-sample-"));
for (const k of ["TAPD_DATA_DIR", "BUZZERCLIP_DATA_DIR"]) process.env[k] = WORK;
for (const k of ["TAPD_DEMO", "READ_ONLY_DEMO", "NEXT_PUBLIC_APP_URL", "TAPD_BASE_URL"]) delete process.env[k];
await import("./ts-loader.mjs");

const { all, db, dirs, one, run } = await import("../src/lib/db.ts");
const { ffmpeg, probe } = await import("../src/lib/ffmpeg.ts");
const { addPlayer, readPlayer } = await import("../src/lib/player-input.ts");
const { createReel, playerClips, queueReel } = await import("../src/lib/reels.ts");
const { draftEmail } = await import("../src/lib/email.ts");
const { matchPrograms, mixDivisions } = await import("../src/lib/match.ts");
const { defaultLook } = await import("../src/lib/types.ts");
const { FILM, FILM_LENGTH, inFilm } = await import("../src/lib/sample-film.ts");

const TEAM = "demo-team", GAME = "sample-game", OUT = path.resolve("sample");
const clip = (n) => path.resolve("public/demo/film", `${n}.mp4`);
const gone = FILM.filter(([n]) => !fs.existsSync(clip(n)));
if (gone.length) { console.error(`Missing stock clips: ${gone.map(([n]) => n).join(", ")}. See sample/CREDITS.md.`); process.exit(1); }

// Name, jersey, position, grad year, height, GPA, city. All invented.
const ROSTER = [
  ["Maya Hill", 3, "PG", 2027, `5'9"`, 3.8, "Richmond"], ["Kayla Cole", 7, "PF", 2027, `6'0"`, 2.8, "Newport News"], ["Nia Fields", 4, "SF", 2028, `5'10"`, 3.0, "Chesapeake"],
  ["Ava Kim", 5, "PG", 2029, `5'6"`, 4.0, "Henrico"], ["Tess Dunn", 67, "PF", 2028, `5'11"`, 2.9, "Suffolk"], ["Jaylin Brooks", 24, "SF", 2027, `5'11"`, 3.2, "Norfolk"],
  ["Jordan Navarro", 95, "SG", 2028, `5'8"`, 3.9, "Richmond"], ["Taylor Brandt", 32, "C", 2027, `6'2"`, 3.4, "Hampton"], ["Devin Price", 1, "PG", 2028, `5'7"`, 3.1, "Petersburg"],
  ["Sam Whitaker", 14, "SG", 2029, `5'8"`, 3.7, "Richmond"],
];
// Clip, second in that clip, jersey, play, start, end, starred. Matched by eye.
const PLAYS = [
  ["12", 7.4, 3, "finish", 3.2, 9.4, 1], ["12", 15.4, 3, "big", 13.6, 19.6, 1], ["6767262", 9.2, 3, "assist", 4, 9.9], ["11", 6.2, 3, "three", 2.1, 7, 1],
  ["05", 6.6, 7, "assist", 5, 8.4, 1], ["05", 8.2, 5, "defense", 6.8, 11], ["06", 1.2, 67, "assist", 0, 2.6], ["06", 2.9, 24, "finish", 0.8, 4, 1],
  ["07", 1.6, 4, "defense", 0.2, 2.8], ["07", 4.2, 24, "defense", 3.4, 6.4], ["01", 1.1, 95, "defense", 0, 3.4], ["01", 7, 32, "defense", 5.4, 8.2, 1], ["01", 8.7, 1, "defense", 7.4, 10.4], ["02", 9.6, 14, "defense", 7.6, 11.4],
];
// How far across to cut the tall picture in each of the sample player's plays, in order. T is seconds into the clip.
const ACROSS = { finish: "if(lt(T,5.2),1350,if(lt(T,7),1350-(T-5.2)/1.8*550,800-min(T-7,1)*85))", big: "if(lt(T,17),700,700+min((T-17)/2,1)*150)", assist: "if(lt(T,8),1110,1110-min(T-8,1)*110)", three: "if(lt(T,5),540,540-min((T-5)/1.2,1)*180)" };
const ORDER = ["finish", "three", "assist", "big"];

const ENC = ["-c:v", "libx264", "-preset", "slow", "-pix_fmt", "yuv420p", "-g", "60"];
/** The clips come from different cameras. One color setup keeps the film from switching partway through, which some players handle badly. */
const COLOR = "scale=out_color_matrix=bt709:out_range=tv,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,format=yuv420p,setsar=1";
const still = (file, t, to, w = 1280) => ffmpeg(["-ss", String(t), "-i", file, "-frames:v", "1", "-update", "1", "-vf", `scale=${w}:-2`, to]);

try {
  console.log("Joining the game");
  const parts = FILM.map(([, from, len], i) => `[${i}:v]trim=${from}:${from + len},setpts=PTS-STARTPTS,fps=30,scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,${COLOR}[v${i}]`).join(";");
  const film = path.join(dirs.games, `${GAME}.mp4`);
  db();
  await ffmpeg([...FILM.flatMap(([n]) => ["-i", clip(n)]), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
    "-filter_complex", `${parts};${FILM.map((_, i) => `[v${i}]`).join("")}concat=n=${FILM.length}:v=1[v]`, "-map", "[v]", "-map", `${FILM.length}:a`, "-t", String(FILM_LENGTH), "-map_metadata", "-1",
    ...ENC, "-crf", "31", "-c:a", "aac", "-b:a", "32k", "-movflags", "+faststart", film]);
  await still(film, inFilm("12", 4.6), path.join(dirs.games, `${GAME}.jpg`));
  const { duration } = await probe(film);

  run("INSERT INTO teams (id,name,sport,season) VALUES (?,?,?,?)", TEAM, "Westside Wolves (Demo)", "Basketball", "2026-27 Club");
  const player = new Map();
  for (const [name, jersey, position, grad_year, height, gpa, city] of ROSTER)
    player.set(jersey, addPlayer(TEAM, readPlayer({ name, jersey: String(jersey), position, grad_year, height, gpa, city, state: "VA", squad: "women",
      // 555-01xx numbers and example.com addresses can never belong to a real person.
      email: `${name.toLowerCase().replace(" ", ".")}@example.com`, phone: `(804) 555-01${String(jersey).padStart(2, "0")}`,
      ...(jersey === 3 && { instagram: "tapd_sample_player", tiktok: "tapd_sample_player" }),
      hs_coach: "Coach Dana Whitlock (sample)", hs_coach_contact: "d.whitlock@example.com", aau_coach: "Coach Ray Santos (sample)", aau_coach_contact: "(804) 555-0190",
      bio: jersey === 3 ? "Two-year starter at point guard. Plays AAU in the summer and keeps a 3.8 in honors classes. (Sample player.)" : "" })));
  const maya = player.get(3);
  for (const [jersey, id] of player) run("UPDATE players SET slug=? WHERE id=?", ROSTER.find((r) => r[1] === jersey)[0].toLowerCase().replace(" ", "-"), id);
  await ffmpeg(["-i", "public/images/athletes/teen-girl-holding-basketball-1280.webp", "-frames:v", "1", "-update", "1", "-map_metadata", "-1", "-vf", "crop=700:700:560:90", "-q:v", "3", path.join(dirs.photos, `${maya}.jpg`)]);
  run("UPDATE players SET photo=? WHERE id=?", Date.now(), maya);
  run(`INSERT INTO games (id,team_id,title,game_date,source,status,file,duration,width,height,has_audio) VALUES (?,?,?,?,'upload','ready',?,?,1280,720,1)`,
    GAME, TEAM, "vs. Central High", "2026-12-12", `${GAME}.mp4`, duration);
  PLAYS.forEach(([c, t, jersey, type, start, end, star], i) => run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,starred) VALUES (?,?,?,?,?,?,?,?)", `sample-tag-${i}`, GAME, player.get(jersey), type, inFilm(c, t), inFilm(c, start), inFilm(c, end), star ? 1 : 0));

  console.log("Cutting reels");
  const mine = playerClips(maya), cuts = ORDER.map((type) => mine.find((c) => c.type === type)), tall = [];
  for (const c of cuts) {
    const [name, , , , start, end] = PLAYS.find((p) => p[2] === 3 && p[3] === c.type), to = path.join(WORK, `tall-${c.type}.mp4`);
    await ffmpeg(["-ss", String(start), "-t", String(end - start), "-i", clip(name), "-vf", `fps=30,crop=w='trunc(ih*9/32)*2':h=ih:x='${ACROSS[c.type].replaceAll("T", `(t+${start})`)}':y=0,scale=1080:1920:flags=lanczos,${COLOR}`, "-an", ...ENC, "-crf", "16", to]);
    tall.push({ ...c, t: c.t - c.start, start: 0, end: end - start, file: path.relative(dirs.games, to), has_audio: 0, gw: 1080, gh: 1920 });
  }
  const reels = { coach: createReel(maya, "coach", cuts.map((c) => ({ id: c.id }))), social: queueReel(maya, "social", tall, { ...defaultLook("social"), music: { track: "tip-off", volume: 80, game: "low" } }) };
  for (;;) {
    const rows = Object.values(reels).map((id) => one("SELECT status, error FROM reels WHERE id=?", id)), bad = rows.find((r) => r.status === "failed");
    if (bad) throw new Error(bad.error);
    if (rows.every((r) => r.status === "ready")) break;
    await new Promise((r) => setTimeout(r, 200));
  }

  const p = one("SELECT * FROM players WHERE id=?", maya), top = mixDivisions(matchPrograms(p, all("SELECT * FROM programs")));
  ["Replied", "Viewed", "Viewed", "Sent", "Matched"].forEach((status, i) => {
    const { subject, body } = draftEmail(p, top[i].program, "Westside Wolves", `http://localhost:3100/p/${p.slug}?from=${top[i].program.id}`, ["three", "finish"]);
    run("INSERT INTO outreach (id,player_id,program_id,status,subject,body) VALUES (?,?,?,?,?,?)", `sample-outreach-${i}`, maya, top[i].program.id, status, subject, body);
  });
  [["Computer", 27, 3 * 3600], ["Phone", 12, 86400], ["Computer", 24, 2 * 86400], ["Phone", 0, 2 * 86400 + 900]].forEach(([device, seconds, ago], i) =>
    run("INSERT INTO views (id,player_id,device,watched,seconds,created_at) VALUES (?,?,?,?,?,datetime('now',?))", `sample-view-${i}`, maya, device, seconds ? 1 : 0, seconds, `-${ago} seconds`));
  run("INSERT INTO promo_codes (code,owner,player_id) VALUES ('HILL3','Maya Hill (sample)',?)", maya);
  for (let i = 0; i < 4; i++) run("INSERT INTO ambassador_referrals (id,code,plan,amount,createdAt) VALUES (?,'HILL3','first_game',700,datetime('now',?))", `sample-use-${i}`, `-${i * 2 + 1} days`);

  console.log("Packing");
  const now = Date.now(), ours = "player_id IN (SELECT id FROM players WHERE team_id='demo-team')";
  const tables = [["teams", "id='demo-team'"], ["players", "team_id='demo-team'"], ["games", "team_id='demo-team'"], ["tags", "game_id='sample-game'"], ["reels", ours], ["reel_clips", `reel_id IN (SELECT id FROM reels WHERE ${ours})`],
    ["outreach", ours], ["views", ours], ["promo_codes", "code='HILL3'"], ["ambassador_referrals", "code='HILL3'"]].map(([table, where]) => [table, all(`SELECT * FROM ${table} WHERE ${where}`).map((row) => {
    const ago = {};
    for (const [k, v] of Object.entries(row)) if (v === null) delete row[k]; else if (/^(created_?at|updated_at)$/i.test(k)) { ago[k] = Math.max(0, Math.round((now - Date.parse(`${v.replace(" ", "T")}Z`)) / 1000)); delete row[k]; }
    return Object.keys(ago).length ? { ...row, ago } : row;
  })]);
  const names = [...[...player].map(([jersey, id]) => [id, `sample-p${jersey}`]), [reels.coach, "sample-reel-coach"], [reels.social, "sample-reel-social"]];
  const rename = (s) => names.reduce((x, [from, to]) => x.replaceAll(from, to), s);
  for (const f of fs.readdirSync(OUT)) if (/\.(mp4|jpg|json)$/.test(f)) fs.rmSync(path.join(OUT, f));
  const files = [];
  for (const kind of ["games", "reels", "photos"]) for (const f of fs.readdirSync(dirs[kind]).filter((x) => /\.(mp4|jpg)$/.test(x))) {
    const to = rename(f); files.push([kind, to]);
    // Small enough to keep in the project. The cuts stay on the same frames.
    if (kind === "reels" && f.endsWith(".mp4")) await ffmpeg(["-i", path.join(dirs[kind], f), "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-g", "60", ...(f.startsWith(reels.social) ? ["-vf", "scale=720:1280:flags=lanczos"] : []), "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", path.join(OUT, to)]);
    else fs.copyFileSync(path.join(dirs[kind], f), path.join(OUT, to));
  }
  const body = rename(JSON.stringify({ tables, files }, null, 1)), version = createHash("sha256").update(body);
  for (const [, f] of files) version.update(fs.readFileSync(path.join(OUT, f)));
  fs.writeFileSync(path.join(OUT, "data.json"), `${body.replace("{", `{\n "version": "${version.digest("hex").slice(0, 12)}",`)}\n`);
  for (const f of fs.readdirSync(OUT)) console.log(`  ${f}  ${(fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(2)} MB`);
  for (const r of all("SELECT kind, duration FROM reels")) console.log(`  ${r.kind} reel: ${r.duration.toFixed(1)}s`);
  db().close();
} catch (e) { console.error("The sample could not be built:", e); process.exitCode = 1; }
finally { fs.rmSync(WORK, { recursive: true, force: true, maxRetries: 5 }); }
