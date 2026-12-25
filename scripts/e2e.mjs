// End-to-end check against a production build, using a throwaway data folder.
// Run: npm run build && npm run test:e2e
import { execFileSync, spawn, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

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

let aiAsked = null;
const ai = http.createServer((q, s) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => {
  const body = JSON.parse(b); aiAsked ??= body;
  const plays = body.messages[0].content[0].text === "0s" ? [{ seconds: 75, type: "defense", jersey: "7", note: "Steal" }, { seconds: 9999, type: "score", jersey: "", note: "Out of range" }] : [];
  s.setHeader("content-type", "application/json");
  s.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify({ plays }) }] }));
}); }).listen(AI);

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(PORT)], { cwd: root,
  env: { ...process.env, BUZZERCLIP_DATA_DIR: path.join(work, "data"), ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI}` } });
let log = ""; server.stdout.on("data", (d) => (log += d)); server.stderr.on("data", (d) => (log += d));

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
  let team, p7, p12, game, tags = {};
  await check("team and roster, with bad input refused", async () => {
    team = (await call("/api/teams", "POST", { name: "Test Wolves", sport: "Basketball", season: "2026-27" })).id;
    await call("/api/teams", "POST", { name: " " }, 400);
    p7 = (await call(`/api/teams/${team}/players`, "POST", { name: `D'Andre "100%" O'Neil: Jr, 日本`, jersey: "7", position: "Guard", grad_year: "2027", height: `6'2"`, gpa: "3.8" })).id;
    p12 = (await call(`/api/teams/${team}/players`, "POST", { name: "Sam Lee", jersey: "12" })).id;
    await call(`/api/teams/${team}/players`, "POST", { name: "Twin", jersey: "7" }, 400);
    await call(`/api/teams/${team}/players`, "POST", { name: "Bad", jersey: "abc" }, 400);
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
    tags.score = await add("score", 30); tags.big = await add("big", 60); tags.dup = await add("score", 61); tags.to = await add("turnover", 80);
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
    assert.ok(Math.abs(r.duration - (3 + 5 + 10)) < 0.2, `length ${r.duration}`);
    assert.ok(Math.abs(v.duration - a.duration) < 0.1, `sound drift ${v.duration} ${a.duration}`);
    for (const [at, src] of [[3.5, 26.5], [7.5, 30.5], [8.5, 53.5], [17.5, 62.5]]) {
      const got = luma(f, at), ref = luma("game.mp4", src);
      assert.ok(Math.abs(got - ref) < 2.5, `reel ${at}s should show game ${src}s: ${got} vs ${ref}`);
    }
    fs.copyFileSync(f, path.join(work, "coach.mp4"));
  });
  await check("social reel: 9:16, chosen clips in chosen order", async () => {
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
    const { tag } = await call(`/api/games/${silent.game.id}/tags`, "POST", { type: "score", t: 4, player_id: p12 });
    const { id } = await call(`/api/players/${p12}/reels`, "POST", { kind: "coach", tags: [tag.id] });
    assert.equal((await reelDone(p12, id)).status, "ready");
  });
  await check("live chunks join and tags land on the right moment", async () => {
    const { id } = await call("/api/games", "POST", { team_id: team, source: "live", title: "Live" });
    // Chunk 2 starts at 20s on the clock: a 15 second gap, as if the camera was closed and reopened.
    for (const [i, s] of [[0, 0], [1, 20]]) assert.equal((await fetch(`${base}/api/games/${id}/segments?idx=${i}&started=${s}`, { method: "PUT", headers: { "content-type": "video/webm;codecs=vp8" }, body: fs.readFileSync(path.join(work, `c${i}.webm`)) })).status, 200);
    await call(`/api/games/${id}/tags`, "POST", { type: "score", t: 22, player_id: p7 });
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
  await check("player page and view counter", async () => {
    const html = await (await fetch(`${base}/player/${p7}`)).text(); assert.match(html, /3\.80/); assert.match(html, /noindex/);
    const v = await call("/api/views", "POST", { player_id: p7 }); await call("/api/views", "POST", { id: v.id, seconds: 12 }); await call("/api/views", "POST", { id: v.id, seconds: 5 });
    const studio = (await (await fetch(`${base}/studio/${p7}`)).text()).replace(/<!-- -->/g, ""); assert.match(studio, /Opened 1 time, reel watched 1 time/); assert.match(studio, /Watched 0:12/);
    assert.equal((await fetch(`${base}/player/nobody`)).status, 404);
  });
  await check("deleting a game removes its files", async () => {
    await call(`/api/games/${game}`, "DELETE"); assert.ok(!fs.existsSync(path.join(work, "data/games", `${game}.mp4`)));
    assert.deepEqual(fs.readdirSync(path.join(work, "data/tmp")), [], "no temporary files left");
  });
  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error("\nFAILED:", e.message, "\n--- server log ---\n", log.slice(-2500)); process.exitCode = 1;
} finally { server.kill(); ai.close(); ai.closeAllConnections(); }
