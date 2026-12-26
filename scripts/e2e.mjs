// End-to-end check against a production build, using a throwaway data folder.
// Run: npm run build && npm run test:e2e
import { execFile, execFileSync, spawn, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { promisify } from "node:util";
import Database from "better-sqlite3";

const root = path.resolve(import.meta.dirname, ".."), work = path.join(root, ".testdata");
const PORT = 3199, AI = 3198, base = `http://localhost:${PORT}`;
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
const ff = (...a) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...a], { cwd: work, stdio: ["ignore", "pipe", "inherit"] });
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f]));
// Average brightness of one frame. The test film gets brighter by 2 per second, so this reads back the source time.
const luma = (f, t) => { const b = ff("-ss", String(t), "-i", f, "-frames:v", "1", "-vf", "scale=8:8,format=gray", "-f", "rawvideo", "-"); return b.reduce((x, y) => x + y, 0) / b.length; };
const film = (out, ...codec) => ff("-f", "lavfi", "-i", "color=black:s=640x360:r=30:d=100,format=gray,geq=lum='20+2*floor(T)',format=yuv420p",
  "-f", "lavfi", "-i", "sine=440:d=100", "-shortest", ...codec, out);

let passed = 0;
const check = async (name, fn) => { const t = Date.now(); await fn(); passed++; console.log(`ok  ${name} (${Date.now() - t}ms)`); };
const call = async (url, method = "GET", body, want = 200) => {
  const r = await fetch(base + url, { method, body: body && JSON.stringify(body) });
  const j = await r.json();
  assert.equal(r.status, want, `${method} ${url}: ${JSON.stringify(j)}`);
  return j;
};
const until = async (get, done, what) => {
  for (let i = 0; i < 300; i++) { const v = await get(); if (done(v)) return v; await new Promise((r) => setTimeout(r, 200)); }
  throw new Error(`Timed out: ${what}`);
};
const settled = (id) => until(() => call(`/api/games/${id}`), (r) => ["ready", "failed"].includes(r.game.status), "game");
const reelDone = (p, id) => until(async () => (await call(`/api/players/${p}/reels`)).reels.find((r) => r.id === id), (r) => ["ready", "failed"].includes(r.status), "reel");

let aiAsked = null, aiPhoto = null;
const ai = http.createServer((q, s) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => {
  const body = JSON.parse(b); aiAsked ??= body;
  const photo = body.messages[0].content[0].type === "image"; if (photo) aiPhoto = body;
  const plays = body.messages[0].content[0].text === "0s" ? [{ seconds: 75, type: "steal", jersey: "7", note: "Steal" }, { seconds: 9999, type: "finish", jersey: "", note: "Out of range" }] : [];
  s.setHeader("content-type", "application/json");
  s.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(photo ? { players: [{ jersey: "#4", name: "Hill, Marcus", position: "pg", height: "6-2" }] } : { plays }) }] }));
}); }).listen(AI);

// A database from before the rename, so every run also checks the upgrade.
fs.mkdirSync(path.join(work, "data"));
const old = new Database(path.join(work, "data/buzzerclip.db"));
old.exec(`CREATE TABLE teams (id TEXT PRIMARY KEY, name TEXT NOT NULL, sport TEXT NOT NULL, season TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE players (id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE, name TEXT NOT NULL, jersey TEXT NOT NULL, position TEXT NOT NULL DEFAULT '', grad_year INTEGER,
    height TEXT NOT NULL DEFAULT '', gpa REAL, bio TEXT NOT NULL DEFAULT '', UNIQUE(team_id, jersey));
  CREATE TABLE games (id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE, title TEXT NOT NULL, game_date TEXT NOT NULL DEFAULT '', source TEXT NOT NULL, status TEXT NOT NULL,
    step TEXT NOT NULL DEFAULT '', error TEXT, file TEXT, duration REAL NOT NULL DEFAULT 0, width INTEGER NOT NULL DEFAULT 0, height INTEGER NOT NULL DEFAULT 0, has_audio INTEGER NOT NULL DEFAULT 0,
    ai_status TEXT NOT NULL DEFAULT 'idle', ai_message TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE tags (id TEXT PRIMARY KEY, game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE, player_id TEXT REFERENCES players(id) ON DELETE SET NULL, type TEXT NOT NULL,
    t REAL NOT NULL, start REAL NOT NULL, end REAL NOT NULL, starred INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual', created_at TEXT NOT NULL DEFAULT (datetime('now')));
  INSERT INTO teams (id,name,sport) VALUES ('ot','Old Team','Basketball'); INSERT INTO players (id,team_id,name,jersey) VALUES ('op','ot','José Old-Timer','9');
  INSERT INTO games (id,team_id,title,source,status,duration) VALUES ('og','ot','Old game','upload','ready',50); INSERT INTO tags (id,game_id,player_id,type,t,start,end) VALUES ('ox','og','op','score',10,4,12.5);`);
old.close();

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(PORT)], { cwd: root,
  env: { ...process.env, BUZZERCLIP_DATA_DIR: path.join(work, "data"), ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI}` } });
let log = ""; server.stdout.on("data", (d) => (log += d)); server.stderr.on("data", (d) => (log += d));

// A folder with someone's own team in it, which the public demo must refuse.
fs.mkdirSync(path.join(work, "real"));
const real = new Database(path.join(work, "real/tapd.db")); real.exec("CREATE TABLE teams (id TEXT); INSERT INTO teams VALUES ('mine')"); real.close();

// The seed uses its own folder and takes a while, so it runs alongside the other checks.
const seed = async (to = "demo", clips = "none") => (await promisify(execFile)(process.execPath, ["scripts/seed-demo.mjs"], { cwd: root, env: { ...process.env, TAPD_DATA_DIR: path.join(work, to), TAPD_DEMO_FILM: path.join(work, clips), TAPD_BASE_URL: "https://demo.example.com/" } })).stdout;
const seeded = seed(); seeded.catch(() => {});
// Stand-ins for real footage: a plain red wide clip, silent and shorter than some plays, and a plain blue tall one.
fs.mkdirSync(path.join(work, "clips"));
ff("-f", "lavfi", "-i", "color=red:s=1920x1080:r=25:d=7.8", "-pix_fmt", "yuv420p", "clips/game.mp4"); ff("-f", "lavfi", "-i", "color=blue:s=720x1280:r=30:d=12", "-pix_fmt", "yuv420p", "clips/social.mp4");
const filmed = seed("filmed", "clips"); filmed.catch(() => {});

try {
  film("game.mp4", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac");
  ff("-i", "game.mp4", "-t", "12", "-c:v", "mpeg4", "-c:a", "mp3", "odd.avi");
  ff("-i", "game.mp4", "-t", "6", "-an", "-c", "copy", "silent.mp4");
  // Written to a pipe so they carry no duration, like real MediaRecorder output.
  for (const [i, at] of [[0, 0], [1, 50]]) fs.writeFileSync(path.join(work, `c${i}.webm`),
    ff("-ss", String(at), "-i", "game.mp4", "-t", "5", "-c:v", "libvpx", "-deadline", "realtime", "-c:a", "libopus", "-live", "1", "-f", "webm", "-"));
  assert.equal(probe(path.join(work, "c0.webm")).format.duration, undefined);
  await until(() => fetch(base).then((r) => r.ok, () => false), Boolean, "server");

  await check("reel fonts load (FFmpeg swaps in a random font without failing)", async () => {
    for (const w of [600, 700]) {
      const r = spawnSync("ffmpeg", ["-loglevel", "verbose", "-f", "lavfi", "-i", "color=s=64x64", "-frames:v", "1", "-vf", `drawtext=fontfile=barlow-condensed-${w}.ttf:text=A`, "-f", "null", "-"], { cwd: path.join(root, "assets/fonts"), encoding: "utf8" });
      assert.equal(r.status, 0); assert.doesNotMatch(r.stderr, /Using "/);
    }
  });
  await check("a BuzzerClip database upgrades in place", async () => {
    const { tags } = await call("/api/games/og"); assert.equal(tags[0].type, "finish"); assert.equal(tags[0].player_id, "op");
    const r = await fetch(`${base}/player/op`); assert.equal(r.status, 200); assert.match(r.url, /\/p\/jose-old-timer-[a-z2-9]{6}$/);
  });
  await check("contact details and photos are checked and saved", async () => {
    const me = { name: "Kai Moss", jersey: "8", email: "parent@example.com", phone: "(804) 555-0108", instagram: "https://www.instagram.com/kai.moss/?hl=en", tiktok: "@kaimoss", hs_coach: "Coach Lee", hs_coach_contact: "lee@example.com" };
    const { id: t } = await call("/api/teams", "POST", { name: "Photo Team", sport: "Basketball" });
    for (const bad of [{ email: "nope" }, { phone: "call me" }, { instagram: "a b!" }]) await call(`/api/teams/${t}/players`, "POST", { ...me, ...bad }, 400);
    const { id } = await call(`/api/teams/${t}/players`, "POST", me), row = () => { const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); const r = d.prepare("SELECT * FROM players WHERE id=?").get(id); d.close(); return r; };
    assert.deepEqual([row().instagram, row().tiktok, row().photo], ["kai.moss", "kaimoss", 0]);
    await call(`/api/players/${id}`, "PATCH", { ...me, aau_coach: "Coach Diaz" }); assert.equal(row().aau_coach, "Coach Diaz"); assert.equal(row().email, "parent@example.com");
    const page = async () => (await (await fetch(`${base}/p/${row().slug}`)).text()).replace(/<!-- -->/g, "");
    let html = await page(); for (const s of ["mailto:parent@example.com", "tel:8045550108", "instagram.com/kai.moss", "Coach Lee", "Coach Diaz", "Number 8", "Share Link", "Email Athlete", "Email High School Coach", "mailto:lee@example.com"]) assert.ok(html.includes(s), s);
    ff("-f", "lavfi", "-i", "color=red:s=300x500", "-frames:v", "1", "-metadata", "comment=secret-place", "face.jpg");
    const put = (body) => fetch(`${base}/api/players/${id}/photo`, { method: "PUT", body });
    assert.equal((await put("<svg/>")).status, 400); assert.equal((await put(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500)]))).status, 400); assert.equal(row().photo, 0);
    assert.equal((await put(fs.readFileSync(path.join(work, "face.jpg")))).status, 200); assert.ok(row().photo > 0);
    const r = await fetch(`${base}/media/photo/${id}`), jpg = Buffer.from(await r.arrayBuffer()); assert.equal(r.headers.get("content-type"), "image/jpeg"); assert.ok(!jpg.includes("secret-place"));
    fs.writeFileSync(path.join(work, "saved.jpg"), jpg); const v = probe(path.join(work, "saved.jpg")).streams[0]; assert.deepEqual([v.width, v.height], [900, 900]);
    html = await page(); assert.ok(html.includes(`/media/photo/${id}`));
    await call(`/api/players/${id}`, "DELETE"); assert.equal((await fetch(`${base}/media/photo/${id}`)).status, 404); assert.ok(!fs.existsSync(path.join(work, "data/photos", `${id}.jpg`)));
  });
  await check("waitlist saves each email once", async () => {
    await call("/api/waitlist", "POST", { email: " Mom@Example.com " }); await call("/api/waitlist", "POST", { email: "mom@example.com" }); await call("/api/waitlist", "POST", { email: "mom" }, 400);
    const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); assert.deepEqual(d.prepare("SELECT email FROM waitlist").all(), [{ email: "mom@example.com" }]); d.close();
  });
  let ana, team, p7, p12, game, tags = {};
  await check("team and roster, with bad input refused", async () => {
    team = (await call("/api/teams", "POST", { name: "Test Wolves", sport: "Basketball", season: "2026-27" })).id;
    await call("/api/teams", "POST", { name: " " }, 400);
    p7 = (await call(`/api/teams/${team}/players`, "POST", { name: `D'Andre "100%" O'Neil: Jr, 日本`, jersey: "7", position: "Guard", grad_year: "2027", height: `6'2"`, gpa: "3.8" })).id;
    p12 = (await call(`/api/teams/${team}/players`, "POST", { name: "Sam Lee", jersey: "12" })).id;
    await call(`/api/teams/${team}/players`, "POST", { name: "Twin", jersey: "7" }, 400);
    await call(`/api/teams/${team}/players`, "POST", { name: "Bad", jersey: "abc" }, 400);
  });
  await check("roster reader handles pasted, MaxPreps, Hudl and Excel layouts", async () => {
    const { parseRoster, checkRoster } = await import("../src/lib/roster.ts");
    const read = (t) => parseRoster(t).rows.map((r) => [r.jersey, r.name, r.position, r.height].join("|"));
    const want = ["4|Marcus Hill|PG|6'2\"", "12|Jordan Brooks|SG|6'4\""];
    for (const t of [`Varsity Roster\n#4 Marcus Hill PG 6'2"\n12 Jordan Brooks - SG - 6'4"`, `4\tMarcus Hill\tPG\t6-2\r\n12\tJordan Brooks\tSG\t6-4`, `4, Marcus Hill, PG, 6’2”\n12, Jordan Brooks, SG, 6 ft 4 in`,
      `4\nMarcus Hill\nSr. • PG • 6'2"\n12\nJordan Brooks\nJr. • SG • 6'4"`, `#\tAthlete Name\tGrade\tPosition\tHeight\tWeight\n4\tMarcus Hill (V)\tSr.\tPG\t6'2"\t180 lbs\n12\tJordan Brooks\tJr.\tSG\t6'4"\t`,
      `\ufeff"First Name","Last Name","Jersey","Position","Height"\n"Marcus","Hill","04","PG","6'2"""\n"Jordan","Brooks","12","SG","4-Jun"`, `Number,Name,Pos,Ht\n4,"Hill, Marcus",PG,74\n12,"Brooks, Jordan",SG,76`]) assert.deepEqual(read(t), want, t);
    assert.deepEqual(read(`#23 D'Andre Hill Jr. PF 6'7"\n00 Mike Smith-Jones G/F 6'3 180 lbs\n5 Ty C Brown Point Guard 5'11`), [`23|D'Andre Hill Jr.|PF|6'7"`, `00|Mike Smith-Jones|Guard|6'3"`, `5|Ty C Brown|PG|5'11"`]);
    assert.deepEqual(parseRoster("Coach: Bob Jones\n#4 Al Lee").skipped, ["Coach: Bob Jones"]);
    const r = (jersey, name = "A B") => ({ jersey, name, position: "", height: "" });
    assert.deepEqual(checkRoster([r("4"), r("5"), r("5"), r(""), r("9", "")], ["4"]).map(Boolean), [true, true, true, true, true]); assert.deepEqual(checkRoster([r("0"), r("00")], []), ["", ""]);
  });
  await check("whole roster saves at once, or not at all", async () => {
    const t = (await call("/api/teams", "POST", { name: "JV" })).id, on = () => { const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); const x = d.prepare("SELECT jersey, name, slug FROM players WHERE team_id=? ORDER BY jersey").all(t); d.close(); return x; };
    const a = { jersey: "4", name: "Marcus Hill", position: "PG", height: `6'2"` }, b = { jersey: "12", name: "Jordan Brooks" }, u = `/api/teams/${t}/roster`;
    await call(u, "POST", { players: [a, { ...b, jersey: "4" }] }, 400); await call(u, "POST", { players: [a, { jersey: "9" }] }, 400); await call(u, "POST", { players: [] }, 400); await call(u, "POST", { players: [a, null] }, 400);
    await call(u, "POST", { players: Array.from({ length: 101 }, () => a) }, 400); await call("/api/teams/nope/roster", "POST", { players: [a] }, 404); assert.equal(on().length, 0);
    assert.equal((await call(u, "POST", { players: [a, b] })).added, 2); assert.equal(on().length, 2); assert.ok(on().every((p) => p.slug));
    await call(u, "POST", { players: [{ jersey: "7", name: "New" }, a] }, 400); assert.equal(on().length, 2);
  });
  await check("upload streams in and becomes ready", async () => {
    game = (await call("/api/games", "POST", { team_id: team, source: "upload", title: "vs. Central" })).id;
    const r = await fetch(`${base}/api/games/${game}/file`, { method: "PUT", body: fs.readFileSync(path.join(work, "game.mp4")) });
    assert.equal(r.status, 200);
    const { game: g } = await settled(game);
    assert.equal(g.status, "ready", g.error); assert.ok(Math.abs(g.duration - 100) < 0.5); assert.equal(g.has_audio, 1);
  });
  await check("video supports seeking by byte range", async () => {
    const r = await fetch(`${base}/media/game/${game}`, { headers: { range: "bytes=100-199" } });
    assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 100);
    assert.match(r.headers.get("content-range"), /^bytes 100-199\//);
    assert.equal((await fetch(`${base}/media/game/${game}`, { headers: { range: "bytes=999999999-" } })).status, 416);
    assert.equal((await fetch(`${base}/media/game/${encodeURIComponent("../buzzerclip.db")}`)).status, 404);
  });
  await check("tagging, trimming and starring", async () => {
    const add = async (type, t, player_id = p7) => (await call(`/api/games/${game}/tags`, "POST", { type, t, player_id })).tag;
    tags.score = await add("finish", 30); tags.big = await add("big", 60); tags.dup = await add("finish", 61); tags.to = await add("turnover", 80);
    assert.deepEqual([tags.score.start, tags.score.end], [24, 32.5]);
    assert.equal((await add("assist", 2, p12)).start, 0);
    const { tag } = await call(`/api/tags/${tags.score.id}`, "PATCH", { start: 26, end: 31, starred: 1 });
    assert.deepEqual([tag.start, tag.end, tag.starred], [26, 31, 1]);
    await call(`/api/tags/${tags.score.id}`, "PATCH", { start: 40 }, 400);
    await call(`/api/games/${game}/tags`, "POST", { type: "nope", t: 3 }, 400);
  });
  await check("coach reel: intro, right clips, right moments", async () => {
    const { id } = await call(`/api/players/${p7}/reels`, "POST", { kind: "coach" });
    const r = await reelDone(p7, id); assert.equal(r.status, "ready", r.error);
    assert.equal(r.clip_count, 2, "starred score and big play; turnover and overlapping score left out");
    const f = path.join(work, "data/reels", r.file), j = probe(f), v = j.streams.find((s) => s.codec_type === "video"), a = j.streams.find((s) => s.codec_type === "audio");
    assert.deepEqual([v.width, v.height, a.codec_name], [1280, 720, "aac"]);
    assert.ok(Math.abs(r.duration - (2.5 + 5 + 10)) < 0.1, `length ${r.duration}`);
    assert.ok(Math.abs(v.duration - a.duration) < 0.1, `sound drift ${v.duration} ${a.duration}`);
    for (const [at, src] of [[3, 26.5], [7, 30.5], [8, 53.5], [17, 62.5]]) {
      const got = luma(f, at), ref = luma("game.mp4", src);
      assert.ok(Math.abs(got - ref) < 2.5, `reel ${at}s should show game ${src}s: ${got} vs ${ref}`);
    }
    const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }), cl = d.prepare("SELECT type, t, at FROM reel_clips WHERE reel_id=? ORDER BY idx").all(id); d.close();
    assert.deepEqual(cl, [{ type: "finish", t: 30, at: 2.5 }, { type: "big", t: 60, at: 7.5 }], "each play's place in the reel");
    fs.copyFileSync(f, path.join(work, "coach.mp4"));
  });
  await check("reel builder lists every play, starred first, with sensible picks", async () => {
    const { clips, picks } = await call(`/api/players/${p7}/clips?kind=coach`);
    assert.deepEqual(picks, [tags.score.id, tags.big.id]); assert.deepEqual(clips.slice(0, 2).map((c) => c.id), picks);
    assert.deepEqual(clips.slice(2).map((c) => c.id).sort(), [tags.dup.id, tags.to.id].sort()); assert.ok(Math.abs(clips[0].length - 100) < 0.5); assert.ok(!("file" in clips[0]));
    await call("/api/players/nope/clips", "GET", undefined, 404);
  });
  await check("social reels: both framings, custom order and trims, tags untouched", async () => {
    const url = `/api/players/${p7}/reels`, before = (await call(`/api/games/${game}`)).tags;
    // Big play cut to 58-61, then the score widened past the start it was tagged with.
    const clips = [{ id: tags.big.id, start: 58, end: 61 }, { id: tags.score.id, start: 24, end: 31.02 }];
    const ids = []; for (const framing of ["full", "zoomed"]) ids.push((await call(url, "POST", { kind: "social", framing, clips })).id);
    const band = (f, t, crop) => { const b = ff("-ss", String(t), "-i", f, "-frames:v", "1", "-vf", `crop=${crop},scale=1:1:flags=area,format=gray`, "-f", "rawvideo", "-"); return b[0]; };
    for (const [i, id] of ids.entries()) {
      const r = await reelDone(p7, id); assert.equal(r.status, "ready", r.error); assert.equal(r.clip_count, 2);
      const f = path.join(work, "data/reels", r.file), s = probe(f).streams, v = s.find((x) => x.codec_type === "video"), a = s.find((x) => x.codec_type === "audio");
      assert.deepEqual([v.width, v.height, v.codec_name, v.pix_fmt, a.codec_name], [1080, 1920, "h264", "yuv420p", "aac"]);
      assert.ok(Math.abs(r.duration - 10.02) < 0.1, `length ${r.duration}`); assert.ok(Math.abs(v.duration - a.duration) < 0.1, "sound drift");
      ff("-v", "error", "-xerror", "-i", f, "-f", "null", "-");
      // Mid-frame shows the trimmed source moment. Only Full Court is darker above and below the film.
      for (const [at, src] of [[1, 59], [2.8, 60.8], [3.5, 24.5], [9.5, 30.5]]) { const got = band(f, at, "600:300:240:810"), ref = luma("game.mp4", src); assert.ok(Math.abs(got - ref) < 3, `${at}s should show ${src}s: ${got} vs ${ref}`); }
      const edge = band(f, 1, "600:60:240:560"), mid = band(f, 1, "600:300:240:810"); if (i) assert.ok(Math.abs(edge - mid) < 3, "zoomed fills the frame"); else assert.ok(mid - edge > 20, `full court has a darker backdrop: ${mid} ${edge}`);
      assert.ok(band(f, 1, "4:4:60:320") < 250 && [...ff("-ss", "1", "-i", f, "-frames:v", "1", "-vf", "crop=900:120:90:280,format=gray", "-f", "rawvideo", "-")].some((x) => x > 230), "the play label is drawn");
    }
    assert.deepEqual((await call(`/api/games/${game}`)).tags, before);
    const { id: out } = await call(url, "POST", { kind: "social", clips: [{ id: tags.big.id, start: -5, end: 2 }, { id: tags.score.id, start: 98, end: 9999 }] });
    const far = await reelDone(p7, out); assert.equal(far.status, "ready", far.error); assert.ok(Math.abs(far.duration - 4) < 0.15, `times outside the film are pulled in: ${far.duration}`);
    const bad = [{ clips: [] }, { clips: [null] }, { clips: [{ id: "nope" }] }, { clips: [{ id: tags.big.id, start: "x" }] }, { clips: [{ id: tags.big.id, start: 60, end: 60.5 }] }, { framing: "wide" }];
    for (const b of bad) await call(url, "POST", { kind: "social", ...b }, 400);
  });
  await check("social reel from a plain list of plays", async () => {
    const { id } = await call(`/api/players/${p7}/reels`, "POST", { kind: "social", tags: [tags.big.id, tags.score.id] });
    const r = await reelDone(p7, id); assert.equal(r.status, "ready", r.error);
    const f = path.join(work, "data/reels", r.file), v = probe(f).streams.find((s) => s.codec_type === "video");
    assert.deepEqual([v.width, v.height], [1080, 1920]); assert.ok(Math.abs(r.duration - 15) < 0.2);
    fs.copyFileSync(f, path.join(work, "social.mp4"));
    const d = await fetch(`${base}/media/reel/${id}?download`); assert.match(d.headers.get("content-disposition"), /attachment/); await d.arrayBuffer();
  });
  await check("other formats convert, silent video works, junk is refused", async () => {
    const add = async (url) => settled((await call("/api/games", "POST", { team_id: team, source: "url", title: "x", url })).id);
    const [odd, silent, missing, notVideo] = await Promise.all([path.join(work, "odd.avi"), path.join(work, "silent.mp4"), path.join(work, "none.mp4"), path.join(root, "package.json")].map(add));
    assert.equal(odd.game.status, "ready", odd.game.error);
    assert.equal(probe(path.join(work, "data/games", odd.game.file)).streams[0].codec_name, "h264");
    assert.equal(silent.game.has_audio, 0);
    assert.equal(missing.game.status, "failed"); assert.equal(notVideo.game.status, "failed");
    const { tag } = await call(`/api/games/${silent.game.id}/tags`, "POST", { type: "finish", t: 4, player_id: p12 });
    const { id } = await call(`/api/players/${p12}/reels`, "POST", { kind: "coach", tags: [tag.id] });
    assert.equal((await reelDone(p12, id)).status, "ready");
  });
  await check("live chunks join and tags land on the right moment", async () => {
    const { id } = await call("/api/games", "POST", { team_id: team, source: "live", title: "Live" });
    // Chunk 2 starts at 20s on the clock: a 15 second gap, as if the camera was closed and reopened.
    for (const [i, s] of [[0, 0], [1, 20]]) assert.equal((await fetch(`${base}/api/games/${id}/segments?idx=${i}&started=${s}`, { method: "PUT", headers: { "content-type": "video/webm;codecs=vp8" }, body: fs.readFileSync(path.join(work, `c${i}.webm`)) })).status, 200);
    await call(`/api/games/${id}/tags`, "POST", { type: "finish", t: 22, player_id: p7 });
    await call(`/api/games/${id}/finish`, "POST");
    const r = await settled(id); assert.equal(r.game.status, "ready", r.game.error);
    assert.ok(Math.abs(r.game.duration - 10) < 0.3, `length ${r.game.duration}`); assert.ok(Math.abs(r.tags[0].t - 7) < 0.2, `tag ${r.tags[0].t}`);
    const got = luma(path.join(work, "data/games", r.game.file), r.tags[0].t + 0.5), ref = luma("game.mp4", 52.5);
    assert.ok(Math.abs(got - ref) < 5, `live frame ${got} vs ${ref}`);
  });
  await check("AI hook samples frames and saves valid plays", async () => {
    await call(`/api/games/${game}/detect`, "POST");
    const r = await until(() => call(`/api/games/${game}`), (x) => x.game.ai_status !== "running", "ai");
    assert.equal(r.game.ai_status, "done", r.game.ai_message);
    const found = r.tags.filter((t) => t.source === "ai"); assert.equal(found.length, 1); assert.equal(found[0].player_id, p7);
    const labels = aiAsked.messages[0].content.filter((c) => c.type === "text").map((c) => c.text); assert.deepEqual(labels.slice(0, 3), ["0s", "3s", "6s"]);
    const img = aiAsked.messages[0].content.filter((c) => c.type === "image")[20]; fs.writeFileSync(path.join(work, "f.jpg"), Buffer.from(img.source.data, "base64"));
    assert.ok(Math.abs(luma("f.jpg", 0) - luma("game.mp4", 60)) < 6, "frame 20 should be the 60s frame");
  });
  await check("roster photo is read, and junk is refused", async () => {
    ff("-f", "lavfi", "-i", "color=white:s=3000x1500", "-frames:v", "1", "page.png");
    const send = async (body, want) => { const r = await fetch(`${base}/api/roster-photo`, { method: "POST", body }), j = await r.json(); assert.equal(r.status, want, JSON.stringify(j)); return j; };
    await send("not a photo", 400);
    assert.deepEqual((await send(fs.readFileSync(path.join(work, "page.png")), 200)).players[0].name, "Hill, Marcus");
    fs.writeFileSync(path.join(work, "sent.jpg"), Buffer.from(aiPhoto.messages[0].content[0].source.data, "base64"));
    assert.equal(probe(path.join(work, "sent.jpg")).streams[0].width, 2000); assert.deepEqual(fs.readdirSync(path.join(work, "data/tmp")).filter((f) => f.startsWith("photo-")), []);
  });
  await check("player page and view counter", async () => {
    const html = await (await fetch(`${base}/player/${p7}`)).text(); assert.match(html, /Made with Tapd/); assert.doesNotMatch(html.replace(/<!-- -->/g, ""), /\d+ views?</); assert.match(html, /3\.80/); assert.match(html, /noindex/); assert.match(html, /Jump to Play/); assert.match(html, /Download (<!-- -->)?16:9/); assert.match(html, /16:9 Coach Reel/); assert.match(html, /Tagged Plays/); assert.doesNotMatch(html, /Turnover/);
    const v = await call("/api/views", "POST", { player_id: p7 }); await call("/api/views", "POST", { id: v.id, seconds: 12 }); await call("/api/views", "POST", { id: v.id, seconds: 5 });
    const studio = (await (await fetch(`${base}/studio/${p7}`)).text()).replace(/<!-- -->/g, ""); assert.match(studio, /Opened 1 time, reel watched 1 time/); assert.match(studio, /Watched 0:12/);
    assert.equal((await fetch(`${base}/player/nobody`)).status, 404);
  });
  await check("every main page loads", async () => {
    for (const u of ["/", "/dashboard", "/athlete", "/ambassadors", `/teams/${team}`, `/games/${game}?player=${p7}`, `/studio/${p7}`, `/athlete/${p7}`, `/outreach/${p7}`]) {
      const r = await fetch(base + u), html = await r.text(); assert.equal(r.status, 200, u); assert.doesNotMatch(html, /buzzerclip/i, u);
      assert.doesNotMatch(html, /API_KEY|yt-dlp|npm run|billed to your key|checkout isn/i, `${u} shows developer wording`);
    }
  });
  await check("promo code: price, one use per profile, bad codes refused", async () => {
    await call("/api/codes", "POST", { code: "hill3", owner: "Marcus" }); await call("/api/codes", "POST", { code: "HILL3", owner: "Copy" }, 400); await call("/api/codes", "POST", { code: "a b", owner: "x" }, 400);
    assert.equal((await call("/api/promo", "POST", { code: " Hill3 " })).price, 7); await call("/api/promo", "POST", { code: "NOPE" }, 404);
    const me = { name: "Ana Ruiz", jersey: "4", position: "PG", height: `5'8"`, gpa: "3.9", grad_year: "2027", city: "Austin", state: "TX", squad: "women" };
    await call("/api/athletes", "POST", { ...me, code: "NOPE" }, 400); await call("/api/athletes", "POST", { ...me, state: "ZZ" }, 400);
    ana = (await call("/api/athletes", "POST", { ...me, code: "HILL3" })).id;
    // Name and number are enough to start. The rest is added later, and only a team of one can be renamed from the player page.
    const { id: quick } = await call("/api/athletes", "POST", { name: "Bo Tran", jersey: "9" }); await call(`/api/players/${quick}`, "PATCH", { height: `6'0"`, state: "TX", team: "Eastside" });
    const mine = await (await fetch(`${base}/athlete/${quick}`)).text(); assert.match(mine, /Eastside/); assert.match(mine, /Bo Tran/);
    await call(`/api/players/${p7}`, "PATCH", { team: "Hijacked" }); assert.doesNotMatch(await (await fetch(`${base}/teams/${team}`)).text(), /Hijacked/);
    const html = (await (await fetch(`${base}/ambassadors`)).text()).replace(/<!-- -->/g, ""); assert.match(html, /HILL3<\/td>.*?text-2xl">1<\/td>/s);
  });
  await check("outreach: short email, film first, status follows the film link", async () => {
    const { outreach: o } = await call("/api/outreach", "POST", { player_id: p7, program_id: "washington-university-in-st-louis" });
    assert.match(o.body, /^Film: http\S+\/p\/\S+\?from=washington-university-in-st-louis\n/); assert.match(o.body, /\nCoach, I'm /, "no coach is named until one is verified"); assert.ok(o.body.split(/\s+/).length < 75, o.body); assert.equal(o.status, "Matched");
    assert.equal((await call("/api/outreach", "POST", { player_id: p7, program_id: o.program_id })).outreach.id, o.id);
    await call(`/api/outreach/${o.id}`, "PATCH", { body: "word ".repeat(75) }, 400); await call(`/api/outreach/${o.id}`, "PATCH", { status: "Lost" }, 400);
    await call(`/api/outreach/${o.id}`, "PATCH", { status: "Sent" }); await call("/api/views", "POST", { player_id: p7, campaign: o.id });
    const again = async (id) => (await call("/api/outreach", "POST", { player_id: p7, program_id: id })).outreach;
    assert.equal((await again(o.program_id)).status, "Viewed");
    // Opening one school's link moves only that school's email.
    const [a, b] = [await again("wabash"), await again("morehouse")];
    for (const x of [a, b]) await call(`/api/outreach/${x.id}`, "PATCH", { status: "Sent" });
    await call("/api/views", "POST", { player_id: p7, campaign: "wabash" });
    assert.equal((await again("wabash")).status, "Viewed"); assert.equal((await again("morehouse")).status, "Sent");
  });
  await check("coach import keeps only what a school publishes", async () => {
    const { readStaff, pickCoaches, questionnaire, addresses, parseRobots, permitted } = await import("./import-coaches.mjs");
    const row = (name, title, mail = "") => `<tr><th><a href="/x">${name}</a></th><td>${title}</td><td>${mail && `<a href='mailto:${mail}'>${mail}</a>`}</td></tr>`;
    const team = `<table>${row("Pat Lee '09", "Head Men&#39;s Basketball Coach/Assistant AD")}${row("Sam O'Neil", "Assistant Coach", "soneil@school.edu")}${row("Jo Diaz", "Assistant Coach / Recruiting Coordinator", "jdiaz@school.edu")}${row("Al Kim", "Strength Coach", "akim@school.edu")}${row("Vacant", "Assistant Coach", "jobs@school.edu")}${row("Bo Ray", "Assistant Coach", "bo.ray@gmail.com")}</table>`;
    const { head, recruiting } = pickCoaches(readStaff(team, "men"));
    assert.deepEqual(head, { name: "Pat Lee", title: "Head Men's Basketball Coach/Assistant AD", email: null }, "a missing address stays empty");
    assert.equal(recruiting.email, "jdiaz@school.edu"); assert.ok(!readStaff(team, "men").some((s) => /Vacant|Al Kim/.test(s.name)));
    assert.equal(readStaff(team, "men").find((s) => s.name === "Bo Ray").email, null, "personal addresses are left out");
    // Cards: the last coach has no address, so the one in the footer must not become theirs.
    const card = (n, t, m) => `<div><a href="/sports/mbkb/coaches/${n.replace(" ", "_")}">${n}</a><p>${t}</p>${m ? `<a href="mailto:${m}">${m}</a>` : ""}</div>`;
    const cards = readStaff(`${card("Ann Fox", "Head Coach", "afox@school.edu")}${card("Lee Moss", "Assistant Coach")}<footer>${"<p>Address</p>".repeat(20)}<a href="mailto:info@school.edu">info@school.edu</a></footer>`, "women");
    assert.deepEqual(cards.map((c) => c.email), ["afox@school.edu", null]);
    // A whole-department directory: only this team's staff counts.
    const dir = `<table><tr><th>Men's Basketball</th></tr>${row("Max Poe", "Head Coach", "mpoe@school.edu")}<tr><th>Women's Basketball</th></tr>${row("Ivy Cole", "Head Coach", "icole@school.edu")}<tr><th>Softball</th></tr>${row("Dee Hart", "Head Coach", "dhart@school.edu")}</table>`;
    assert.deepEqual(readStaff(dir, "women", true).map((s) => s.name), ["Ivy Cole"]); assert.equal(addresses(dir).get("Max Poe"), "mpoe@school.edu");
    const link = (href, t) => `<a href="${href}">${t}</a>`, ask = (h) => questionnaire(h, "https://school.edu/", "men");
    assert.equal(ask(link("/sb_output.aspx?form=3", "Men's Basketball Questionnaire") + link("/sb_output.aspx?form=4", "Softball Questionnaire")), "https://school.edu/sb_output.aspx?form=3");
    assert.equal(ask(link("/sb_output.aspx?form=4", "Recruiting Questionnaire") + link("/sb_output.aspx?form=5", "Recruiting Questionnaire")), null, "forms that can't be told apart are left out");
    assert.equal(ask(link("/sb_output.aspx?form=9", "Ticket Request")), null);
    const rule = parseRobots("User-agent: *\nDisallow: /private\nCrawl-delay: 10\n\nUser-agent: other\nDisallow: /"); assert.equal(rule.delay, 10000);
    assert.equal(permitted(rule, "https://school.edu/private/x"), false); assert.equal(permitted(rule, "https://school.edu/sports"), true);
  });
  await check("school search finds names, conferences and states", async () => {
    const { finds } = await import("../src/lib/programs.ts"), amherst = { name: "Amherst", conference: "New England Small College Athletic Conference", state: "MA" };
    for (const q of ["", "amh", "NESCAC", "ma", "Massachusetts", "new england"]) assert.ok(finds(q, amherst), q);
    for (const q of ["CA", "Maine", "SEC", "amherst ohio"]) assert.ok(!finds(q, amherst), q);
  });
  await check("women's profiles match women's programs only", async () => {
    const page = async (id) => (await (await fetch(`${base}/outreach/${id}`)).text()).replaceAll('\\"', '"');
    const women = await page(ana), men = await page(p7);
    assert.match(women, /"id":"wellesley-women"/); assert.match(women, /"id":"vermont-women"/); assert.doesNotMatch(women, /"squad":"men","/); assert.doesNotMatch(women, /"id":"wabash"/);
    assert.match(men, /"id":"wabash"/); assert.doesNotMatch(men, /-women"/);
    const top = [...men.matchAll(/"division":"(\w+)"/g)].slice(0, 10).map((m) => m[1]); assert.ok(new Set(top).size >= 4, `top matches should mix divisions: ${top}`);
    assert.match(men, /Draft Email/); assert.doesNotMatch(men, /Viewed: open/);
    await call("/api/outreach", "POST", { player_id: ana, program_id: "vermont" }, 400);
    assert.equal((await call("/api/outreach", "POST", { player_id: ana, program_id: "vermont-women" })).outreach.program_id, "vermont-women");
  });
  await check("demo seed fills an empty database and won't duplicate", async () => {
    assert.match(await seeded, /Demo ready/); assert.match(await seed(), /already here/);
    const d = new Database(path.join(work, "demo/tapd.db"), { readonly: true }), n = (t) => d.prepare(`SELECT count(*) n FROM ${t}`).get().n;
    assert.equal(n("players"), 10); for (const s of ["men", "women"]) assert.ok(n(`programs WHERE squad='${s}'`) >= 500);
    assert.equal(n("programs WHERE coalesce(head_coach_name, head_coach_email, recruiting_coach_name, recruiting_coach_email) IS NOT NULL"), 0, "the catalog comes without contacts");
    assert.equal(d.prepare("SELECT count(DISTINCT state) n FROM programs WHERE state<>'DC'").get().n, 50); assert.equal(n("programs WHERE athletics_url IS NULL"), 0);
    assert.equal(n("outreach WHERE body NOT LIKE 'Film: https://demo.example.com/p/%'"), 0); assert.ok(n("tags") >= 25); assert.equal(n("reels WHERE status<>'ready'"), 0);
    assert.equal(d.prepare("SELECT count(DISTINCT division) n FROM programs").get().n, 5); d.close();
  });
  await check("demo seed uses real footage when it is there", async () => {
    assert.match(await filmed, /Using the real footage/);
    const at = path.join(work, "filmed"), d = new Database(path.join(at, "tapd.db"), { readonly: true }), g = d.prepare("SELECT * FROM games").get();
    assert.ok(Math.abs(g.duration - 240) < 0.2, `${g.duration}s`);
    // Average color of a patch: where the drawn game has its score and stamp, and mid-frame.
    const color = (f, t, crop) => [...ff("-ss", String(t), "-i", f, "-frames:v", "1", "-vf", `crop=${crop},scale=1:1:flags=area,format=rgb24`, "-f", "rawvideo", "-")];
    for (const crop of ["400:60:40:30", "200:40:1060:40", "600:300:300:200"]) for (const t of [1, 100, 230]) { const [r, , b] = color(path.join(at, "games", g.file), t, crop); assert.ok(r > 230 && b < 25, `stamp at ${crop}, ${t}s`); }
    const reel = (k) => path.join(at, "reels", d.prepare("SELECT r.file FROM reels r JOIN players p ON p.id=r.player_id WHERE p.jersey='3' AND kind=?").get(k).file);
    assert.ok(color(reel("coach"), 5, "300:300:400:200")[0] > 230); const [r, , b] = color(reel("social"), 5, "200:200:100:900"); assert.ok(b > 230 && r < 25);
    const pass = Math.floor(7.8 * 30 - 1) / 30; for (const t of d.prepare("SELECT * FROM tags").all()) assert.equal(Math.floor(t.start / pass), Math.floor(t.end / pass), `${t.type} at ${t.t} crosses a repeat`);
    d.close();
  });
  await check("public demo: pages and video open, every write is refused", async () => {
    const dir = path.join(work, "demo"), at = "http://localhost:3197", own = { ...process.env, TAPD_DEMO: "1", PORT: "3197", RENDER_EXTERNAL_URL: "https://tapd-test.example.com" };
    // It must not start on a folder holding real teams.
    await assert.rejects(promisify(execFile)(process.execPath, ["scripts/demo-server.mjs"], { cwd: root, env: { ...own, TAPD_DATA_DIR: path.join(work, "real") } }), /aren't the demo/);
    const demo = spawn(process.execPath, ["scripts/demo-server.mjs"], { cwd: root, env: { ...own, TAPD_DATA_DIR: dir } });
    let out = ""; demo.stdout.on("data", (x) => (out += x)); demo.stderr.on("data", (x) => (out += x));
    try {
      await until(async () => out, (o) => o.includes("View-only demo on"), "demo server");
      const read = () => { const d = new Database(path.join(dir, "tapd.db"), { readonly: true }); const r = JSON.stringify(["teams", "players", "games", "tags", "reels", "views", "outreach", "promo_codes", "referrals"].map((t) => d.prepare(`SELECT * FROM ${t} ORDER BY 1`).all())); d.close(); return r; };
      const before = read(), files = () => fs.readdirSync(dir, { recursive: true }).filter((f) => !/-(wal|shm)$/.test(f)).sort().join();
      const [, players, games, tags, reels, , outreach] = JSON.parse(before), had = files(), p = players.find((x) => x.jersey === "3");
      for (const u of ["/", "/dashboard", "/athlete", "/ambassadors", "/teams/demo-team", `/games/${games[0].id}`, `/studio/${p.id}`, `/athlete/${p.id}`, `/outreach/${p.id}`, `/p/${p.slug}`]) assert.equal((await fetch(at + u)).status, 200, u);
      assert.match(await (await fetch(`${at}/dashboard`)).text(), /View-only demo/);
      const pub = await (await fetch(`${at}/p/${p.slug}`)).text(); assert.doesNotMatch(pub, /View-only demo/); assert.match(pub, /Sample player/); assert.doesNotMatch(pub, /Your recruiting page is live/); assert.match(await (await fetch(`${at}/p/${p.slug}?owner=1`)).text(), /Your recruiting page is live/); assert.doesNotMatch(await (await fetch(`${at}/p/${p.slug}?preview=1`)).text(), /Your recruiting page is live/);
      const home = await (await fetch(at + "/")).text(); if (!fs.existsSync("public/demo/center-loop.mp4")) assert.doesNotMatch(home, /<video/);
      assert.doesNotMatch(home, /\$(799|149|79)\b|About half/); for (const t of ["$9.92", "$58.25", "$699", "$119/yr", "$349/yr", "$349–$699/yr", "The full team film room"]) assert.ok(home.includes(t), t);
      const side = async (u) => (await fetch(at + u)).text(); for (const u of ["/dashboard", "/dashboard?role=player", "/dashboard?role=coach"]) assert.match(await side(u), /Upload a Game/); assert.match(await side("/dashboard?role=coach"), /Upload game film or import your roster to start tagging plays/); assert.doesNotMatch(await side("/dashboard?role=coach"), /camera roll/);
      const start = await side("/athlete?new"); for (const x of ["name", "jersey"]) assert.ok(start.includes(`name="${x}"`), x); for (const x of ["height", "gpa", "email", "grad_year"]) assert.ok(!start.includes(`name="${x}"`), `${x} is not asked for before film`);
      const room = await fetch(at + "/film-room", { redirect: "manual" }); assert.equal(room.headers.get("location"), `/games/${games[0].id}`); const studio = await side(`/games/${games[0].id}`); assert.doesNotMatch(studio, /Auto-detect|Not available yet/); assert.match(studio, /<video[^>]+poster="\/media\/game\/[^>]+preload="auto"/); for (const t of ["Play the film", "Make 16:9 Coach Reel", "Make 9:16 Social Reel", "Copy Recruiting Page Link"]) assert.equal(studio.split(t).length, 2, `one ${t}`);
      assert.equal((await fetch(`${at}/media/game/${games[0].id}?poster`)).headers.get("content-type"), "image/jpeg");
      for (const id of ["how", "panel-players", "panel-teams", "breakdown", "compare", "compare-title", "pricing", "faq"]) assert.equal(home.split(`id="${id}"`).length, 2, `one #${id} section`);
      for (const u of [`/p/${p.slug}`, `/games/${games[0].id}`]) assert.ok(home.includes(`href="${u}`), `the home page links to ${u}`);
      for (const x of ["vs. Hudl", "vs. Agencies", "vs. Editors"]) assert.ok(home.includes(x), x); assert.ok(!home.includes("Swipe the table")); assert.ok(!/__|\*\*/.test(home.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ")), "highlight marks are not shown as text");
      const shots = [...new Set([...home.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]))]; assert.equal(shots.length, 5);
      assert.match(pub, /\/media\/photo\//);
      for (const u of [...shots, `/media/photo/${p.id}`]) { const r = await fetch(at + u); assert.equal(r.status, 200, u); assert.equal(r.headers.get("content-type"), "image/jpeg"); assert.ok((await r.arrayBuffer()).byteLength > 20_000, u); }
      assert.equal((await fetch(`${at}/media/reel/${reels[0].id}`, { headers: { Range: "bytes=0-99" } })).status, 206);
      // Finds every write route in the code, so one added later is covered too.
      const ids = { games: games[0].id, players: p.id, tags: tags[0].id, reels: reels[0].id, outreach: outreach[0].id, teams: "demo-team" };
      let tried = 0;
      for (const f of fs.readdirSync(path.join(root, "src/app"), { recursive: true }).map((x) => x.replaceAll("\\", "/")).filter((x) => x.endsWith("route.ts"))) {
        const url = "/" + f.replace("/route.ts", "").replace(/(\w+)\/\[id\]/, (_, k) => `${k}/${ids[k]}`);
        for (const [, method] of fs.readFileSync(path.join(root, "src/app", f), "utf8").matchAll(/export async function (POST|PUT|PATCH|DELETE)/g)) {
          if (url === "/api/promo" || url === "/api/views") continue;
          assert.equal((await fetch(at + url, { method, body: "{}" })).status, 403, `${method} ${url}`); tried++;
        }
      }
      assert.ok(tried >= 15, `only ${tried} write routes found`);
      assert.equal((await fetch(at + "/dashboard", { method: "POST", body: "x" })).status, 403);
      assert.deepEqual(await (await fetch(at + "/api/views", { method: "POST", body: JSON.stringify({ player_id: p.id }) })).json(), { id: null });
      assert.equal((await (await fetch(at + "/api/promo", { method: "POST", body: '{"code":"HILL3"}' })).json()).price, 7);
      assert.equal(read(), before); assert.equal(files(), had);
    } finally { demo.kill(); }
  });
  await check("deleting a game removes its files", async () => {
    await call(`/api/games/${game}`, "DELETE"); assert.ok(!fs.existsSync(path.join(work, "data/games", `${game}.mp4`)));
    assert.deepEqual(fs.readdirSync(path.join(work, "data/tmp")), [], "no temporary files left");
  });
  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error("\nFAILED:", e.message, "\n--- server log ---\n", log.slice(-2500)); process.exitCode = 1;
} finally { server.kill(); ai.close(); ai.closeAllConnections(); }
