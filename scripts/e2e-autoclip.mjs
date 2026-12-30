// End-to-end check of automatic clipping and scouting albums, against a production build with made-up AI answers.
// Run: npm run build && npm run test:e2e
import { execFile, execFileSync, spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { registerHooks } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import Database from "better-sqlite3";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  return next(spec.startsWith("./") && !path.extname(spec) && ctx.parentURL?.includes("/src/lib/") ? `${spec}.ts` : spec, ctx);
} });
const root = path.resolve(import.meta.dirname, ".."), work = path.join(root, ".testdata-clips"), data = path.join(work, "data");
const PORT = 3189, AI = 3188, VISION = 3187, base = `http://localhost:${PORT}`, SECRET = "tracking-secret-for-tests";
fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(data, { recursive: true });
const ff = (...a) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...a], { cwd: work, maxBuffer: 2 ** 28, stdio: ["ignore", "pipe", "inherit"] });
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f]));
const luma = (f, t) => { const b = ff(...(t ? ["-ss", String(t)] : []), "-i", f, "-frames:v", "1", "-vf", "scale=8:8,format=gray", "-f", "rawvideo", "-"); return b.reduce((x, y) => x + y, 0) / b.length; };
/** The middle of everything purple in one frame, as parts of its width and height. Null when there is none. */
const ring = (f, t) => {
  const W = 180, H = Math.round(W * probe(f).streams[0].height / probe(f).streams[0].width), b = ff("-ss", String(t), "-i", f, "-frames:v", "1", "-vf", `scale=${W}:${H},format=rgb24`, "-f", "rawvideo", "-"), at = [];
  // The bottom of a reel carries a purple tag of its own.
  for (let i = 0; i < W * H * 0.8; i++) if (b[i * 3 + 2] - b[i * 3 + 1] > 50) at.push([(i % W) / W, Math.floor(i / W) / H]);
  return at.length > 20 ? [0, 1].map((k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k]))) / 2) : null;
};

const web = globalThis.fetch;
let me = "", passed = 0;
globalThis.fetch = (u, o = {}) => web(u, String(u).startsWith(base) ? { ...o, headers: { ...(me && { cookie: me }), ...o.headers } } : o);
const as = async (who, fn) => { const was = me; me = who; try { return await fn(); } finally { me = was; } };
const sql = (q, ...p) => { const d = new Database(path.join(data, "tapd.db")); try { const s = d.prepare(q); return s.reader ? s.all(...p) : s.run(...p); } finally { d.close(); } };
const check = async (name, fn) => { const t = Date.now(); await fn(); passed++; console.log(`ok  ${name} (${Date.now() - t}ms)`); };
const call = async (url, method = "GET", body, want = 200) => {
  const r = await fetch(base + url, { method, body: body && JSON.stringify(body) }), j = await r.json();
  assert.equal(r.status, want, `${method} ${url}: ${JSON.stringify(j)}`);
  return j;
};
const until = async (get, done, what) => { for (let i = 0; i < 300; i++) { const v = await get(); if (done(v)) return v; await new Promise((r) => setTimeout(r, 200)); } throw new Error(`Timed out: ${what}`); };
const join = async (email, role) => { const r = await web(`${base}/api/auth/signup`, { method: "POST", body: JSON.stringify({ name: "Test Person", email, password: "correct horse", role }) }); assert.equal(r.status, 200); return r.headers.get("set-cookie").split(";")[0]; };

// ---- Stand-ins for Anthropic, the email service and the tracking service ----
/** What the fake model sees in each test game, picked out by the jersey color in the prompt. Every play is told in seconds of film. */
const no = { location_seconds: 0, x: 0, y: 0, location_confidence: 0 }, at = (t, x, y, c = 0.9) => ({ location_seconds: t, x, y, location_confidence: c });
const play = (seconds, type, confidence, jersey, place = no) => ({ seconds, type, confidence, jersey, note: `${type} at ${seconds}`, ...place });
const event = (seconds, labels, more = {}) => ({ seconds, start: seconds - 6, end: seconds + 3, labels, shot: "unknown", turnover: "unknown", result: "unknown", confidence: 0.9, jersey: "", note: "", ...no, ...more });
const verdict = (seconds, type, target, jersey, more = {}) => ({ keep: true, type, seconds, confidence: 0.95, target, jersey, note: "Checked", x: 320, y: 180, location_confidence: 0.5, ...more });
const GAMES = {
  // 95 and 96 are one play, seen by both requests that cover that stretch.
  white: { scan: (from) => (from === 0 ? [play(30, "finish", 0.6, "", at(29, 200, 200)), play(50, "finish", 0.7, "12"), play(60, "steal", 0.5, "23"), play(95, "three", 0.9, "23", at(94, 160, 240))] : [play(96, "three", 0.8, "", at(95, 170, 240))]),
    check: { 30: verdict(30, "finish", "unsure", ""), 50: verdict(50.5, "finish", "no", "12"), 60: verdict(60, "steal", "yes", "23", { keep: false }), 95: verdict(95, "three", "yes", "23", { x: 160, y: 240, location_confidence: 0.95 }) } },
  gold: { bill: 40e6, // Charged for the first stretch only, so its play is always found.
    scan: (from) => (from === 0 ? [play(20, "three", 0.9, "23")] : []), check: {} },
  green: { slow: true, scan: (from) => [play(from + 15, "finish", 0.9, "23")], check: { 15: verdict(15, "finish", "yes", "23"), 105: verdict(105, "finish", "yes", "23") } },
  red: { scan: (from) => (from === 0 ? [event(20, ["scoring"], { shot: "three", jersey: "4" }), event(40, ["turnover"], { turnover: "bad pass" }), event(60, ["fastbreak"], { result: "missed", confidence: 0.65 }), event(80, ["scoring"], { shot: "rim", ...at(79, 320, 180) }), event(95, ["scoring", "freethrow"])] : [event(112, ["allowed"], { shot: "midrange", confidence: 0.4 })]),
    check: { 60: { real: true, seconds: 60, labels: ["fastbreak"], shot: "unknown", turnover: "unknown", result: "missed", confidence: 0.8, jersey: "", note: "", ...no }, 80: { real: true, seconds: 80, labels: ["scoring"], shot: "rim", turnover: "unknown", result: "unknown", confidence: 0.9, jersey: "", note: "layup", ...at(79, 320, 180) }, 112: { real: false, seconds: 112, labels: [], shot: "unknown", turnover: "unknown", result: "unknown", confidence: 0.9, jersey: "", note: "" } } },
  // Searched while it's being converted.
  navy: { scan: (from) => (from === 0 ? [play(30, "finish", 0.6, "", at(29, 200, 200))] : [play(100, "three", 0.9, "")]), check: { 30: verdict(30, "finish", "yes", ""), 100: verdict(100, "three", "yes", "") } },
  // The longer stretch is the one held back, so the restart comes well before the conversion ends.
  purple: { slow: true, first: true, scan: (from) => from > 63 ? [] : [play(from + 15, "finish", 0.9, "")], check: { 15: verdict(15, "finish", "yes", ""), 78: verdict(78, "finish", "yes", "") } },
  blue: { scan: (from) => (from === 0 ? [event(30, ["scoring", "fastbreak"], { shot: "rim", result: "made", jersey: "4" })] : []), check: {} },
};
const asked = [], mail = [];
let hold = null, seenBySecret = [], vision = "down";
const read = (q) => new Promise((ok) => { const b = []; q.on("data", (d) => b.push(d)); q.on("end", () => ok(Buffer.concat(b))); });
const ai = http.createServer(async (q, s) => {
  const body = JSON.parse(await read(q)), send = (o) => { s.setHeader("content-type", "application/json"); s.end(JSON.stringify(o)); };
  if (q.url === "/emails") { mail.push(body); return send({ id: "m" }); }
  const parts = body.messages[0].content, prompt = parts.at(-1).text, props = body.output_config.format.schema.properties, times = parts.filter((p) => p.type === "text" && /^[\d.]+s$/.test(p.text)).map((p) => parseFloat(p.text));
  const color = Object.keys(GAMES).find((c) => prompt.includes(`${c} jersey`) || prompt.includes(`wears ${c}`) || prompt.includes(`is ${c}`)), g = GAMES[color];
  const stage = props.plays || props.events ? "scan" : props.keep || props.real ? "check" : "jersey", ask = { color, stage, model: body.model, from: times[0], body, status: sql("SELECT status FROM games ORDER BY rowid DESC LIMIT 1")[0]?.status };
  asked.push(ask);
  if (g.slow && stage === "scan" && (ask.from > 0) !== !!g.first && hold) await hold;
  const near = Number(/near ([\d.]+)s/.exec(prompt)?.[1]);
  const out = stage === "jersey" ? { jersey: "5" } : stage === "check" ? g.check[near] : props.plays ? { plays: g.scan(ask.from) } : { events: g.scan(ask.from) };
  if (!out) { s.statusCode = 400; return send({ type: "error", error: { type: "invalid_request_error", message: `Nothing planned for ${color} ${stage} ${near}` } }); }
  send({ id: "m", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", usage: { input_tokens: ask.from === 0 && g.bill || 10_000, output_tokens: 1000 }, content: [{ type: "text", text: JSON.stringify(out) }] });
}).listen(AI);
const tracker = http.createServer(async (q, s) => {
  const b = await read(q); seenBySecret.push({ url: q.url, key: q.headers.authorization, form: b.toString("latin1") });
  if (vision === "down") { s.statusCode = 500; return s.end("broken"); }
  const box = (id, x) => ({ id, x1: x - 0.05, y1: 0.3, x2: x + 0.05, y2: 0.7 });
  s.setHeader("content-type", "application/json");
  s.end(JSON.stringify({ confidence: 0.9, track: 2, team: "target", frames: Array.from({ length: 80 }, (_, i) => ({ t: i / 15, boxes: [box(1, 0.2), box(2, 0.5)] })), crops: [{ data: crop, w: 100, h: 120 }] }));
}).listen(VISION);

const env = { ...process.env, BUZZERCLIP_DATA_DIR: "", TAPD_DATA_DIR: data, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI}`, TAPD_AUTOCLIP: "on", TAPD_AUTOCLIP_MAX_USD_PER_GAME: "", TAPD_AUTOCLIP_GAMES_PER_MONTH: "5",
  TAPD_AUTOCLIP_MAX_VERIFY: "", TAPD_AUTOCLIP_AT_ONCE: "", TAPD_AUTOCLIP_CUTS: "", TAPD_AUTOCLIP_SPOTLIGHT: "", TAPD_AUTOCLIP_VERIFY_MODEL: "", TAPD_SCOUT_MAX_VERIFY: "", READ_ONLY_DEMO: "", TAPD_DEMO: "", TAPD_DEV_UNLOCK: "", TAPD_LOCAL_FILES: "1", SESSION_SECRET: "e2e", NEXT_PUBLIC_APP_URL: base,
  RESEND_API_KEY: "re_test", RESEND_FROM_EMAIL: "Tapd <hi@example.com>", RESEND_API_BASE: `http://127.0.0.1:${AI}`, STRIPE_SECRET_KEY: "", TAPD_VISION_TIMEOUT: "10" };
let log = "", server;
const start = async (more) => {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(PORT)], { cwd: root, env: { ...env, ...more } });
  server.stdout.on("data", (d) => (log += d)); server.stderr.on("data", (d) => (log += d));
  await until(() => web(base).then((r) => r.ok, () => false), Boolean, "server");
};
const stop = async () => { const gone = new Promise((ok) => server.once("exit", ok)); server.kill(); await gone; };

let crop, team, p23, p12, game, coach;
const game1 = (more) => call("/api/games", "POST", { team_id: team, source: "url", url: path.join(work, "game.mp4"), title: "vs. Central", ...more }).then((r) => r.id);
const searched = (id) => until(() => call(`/api/games/${id}`), (r) => r.game.status === "failed" || ["done", "failed"].includes(r.game.ai_status), "plays");
const found = (id) => sql("SELECT * FROM ai_candidates WHERE game_id=? ORDER BY t", id);

try {
  ff("-f", "lavfi", "-i", "color=black:s=640x360:r=30:d=120,format=gray,geq=lum='20+1.5*floor(T)',format=yuv420p", "-f", "lavfi", "-i", "sine=440:d=120", "-shortest", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "game.mp4");
  crop = ff("-f", "lavfi", "-i", "color=red:s=100x120", "-frames:v", "1", "-f", "mjpeg", "-").toString("base64");

  await check("cost math, including Haiku's higher price for long prompts", async () => {
    const { costOf, imageTokens } = await import("../src/lib/cost.ts"), { chunks } = await import("../src/lib/plays.ts"), { autoclipFor } = await import("../src/lib/sports.ts"), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
    near(costOf("claude-haiku-5-5", { input: 100_000, output: 1000 }), 0.0105); near(costOf("claude-haiku-5-5", { input: 100_001, output: 1000 }), 0.0525005);
    near(costOf("claude-haiku-5-5", { input: 60_000, output: 0, cacheRead: 60_000 }), (0.006 + 0.0006) * 5);
    near(costOf("claude-sonnet-5-6", { input: 200_000, output: 1000 }), 0.41); near(costOf("claude-sonnet-5-6", { input: 0, output: 0, cacheRead: 1e6, cacheWrite: 1e6 }), 2.6);
    near(costOf("something-new", { input: 1e6, output: 0 }), 5); assert.equal(imageTokens(1280, 720), 46 * 26); assert.equal(imageTokens(29, 28), 2);
    // Every request for a whole game stays under the price step, covers all the film, and overlaps its neighbour.
    for (const [width, height] of [[1920, 1080], [1080, 1920], [640, 360]]) {
      const film = { file: "", duration: 5400, width, height }, c = chunks(film, autoclipFor("Basketball"), false), long = Math.min(1280, Math.max(width, height)), k = long / Math.max(width, height);
      assert.equal(c[0].start, 0); assert.equal(c.at(-1).end, 5400);
      for (const [i, x] of c.entries()) { assert.ok((x.end - x.start) * (imageTokens(width * k, height * k) + 12) < 95_000); if (i) assert.equal(c[i - 1].end - x.start, 10); }
    }
  });

  await check("timeouts and slow play get fewer pictures, and nothing is left out for long", async () => {
    const { chunks, pace, sampled, timesFrom } = await import("../src/lib/plays.ts"), { autoclipFor } = await import("../src/lib/sports.ts");
    // A panning camera: play, a 60-second timeout, play, a 20-second free throw, play.
    const by = (t) => (t > 200 && t <= 260 ? 1 : t > 400 && t <= 420 ? 4 : 20), moves = Array.from({ length: 300 }, (_, i) => ({ t: (i + 1) * 2, by: by((i + 1) * 2) })), times = timesFrom(moves, 0, 600), count = (a, b) => times.filter((t) => t >= a && t < b).length;
    assert.equal(count(0, 200), 200, "play is seen every second"); assert.ok(count(210, 250) <= 5, "a timeout is hardly looked at"); assert.ok(count(404, 416) >= 6 && count(404, 416) <= 9, "a free throw still is"); assert.equal(count(416, 600), 184);
    assert.ok(times.every((t, i) => !i || t - times[i - 1] <= 10)); assert.equal(timesFrom(moves.map((m) => ({ ...m, by: 2 })), 0, 600), undefined, "a camera that never moves says nothing");
    const film = { file: "", duration: 600, width: 1920, height: 1080, times }, c = chunks(film, autoclipFor("Basketball"), true); assert.equal(c[0].start, 0); assert.equal(c.at(-1).end, 600); assert.deepEqual([...new Set(c.flatMap((x) => sampled(film, 1, x.start, x.end)))], times); assert.ok(c.every((x) => sampled(film, 1, x.start, x.end).length <= 73)); for (const [i, x] of c.entries()) if (i) assert.ok(c[i - 1].end - x.start >= 1);
    // The same from a real file: 80 seconds of movement around a minute of nothing.
    ff("-f", "lavfi", "-i", "testsrc2=s=320x180:r=10:d=40,scroll=h=0.07", "-f", "lavfi", "-i", "color=gray:s=320x180:r=10:d=60", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=10:d=40,scroll=h=0.07", "-filter_complex", "[0][1][2]concat=n=3", "-c:v", "libx264", "-preset", "ultrafast", "pace.mp4");
    const seen = await pace({ file: path.join(work, "pace.mp4"), duration: 140, width: 320, height: 180 }); assert.ok(seen, "movement was found"); assert.ok(seen.filter((t) => t >= 49 && t < 94).length <= 6); assert.ok(seen.filter((t) => t < 40).length === 40 && seen.filter((t) => t >= 100).length >= 39);
  });

  await check("a scorer's number comes from full-size crops, and the stronger model steps in when they don't settle it", async () => {
    const { recheck } = await import("../src/lib/plays.ts"), { autoclipFor } = await import("../src/lib/sports.ts"), film = { file: path.join(work, "game.mp4"), duration: 120, width: 640, height: 360 }, dir = path.join(work, "crops"); fs.mkdirSync(dir);
    const look = async (crops, small, strong) => { const calls = [], v = await recheck({ film, dir, sport: autoclipFor("Basketball"), target: { mode: "scout", jersey: "", color: "white", roster: "" }, model: "claude-sonnet-5-6", ask: async (stage, a) => {
      calls.push([stage, a.model.split("-")[1], a.pics.length]); if (stage === "jersey") assert.ok(a.pics.every((p) => p.w === 448 && p.h === 448));
      else { assert.equal(a.pics.at(-1).label, "50s", "the score is seen ten seconds on"); assert.equal(a.pics.length, 23); }
      const base = { real: true, seconds: 40, labels: ["scoring"], shot: "rim", turnover: "", result: "", confidence: 0.9, jersey: "", note: "", ...at(39.5, 320, 180) }; return { refused: false, data: stage === "jersey" ? { jersey: crops.shift() } : { ...base, ...(a.model.includes("haiku") ? small : strong) } }; } }, "claude-haiku-5-5", { t: 40, labels: ["scoring"], jersey: "", note: "" }); return [v.jersey, calls.map((c) => c.slice(0, 2).join(" ")).join(", ")]; };
    assert.deepEqual(await look(["2"], {}, {}), ["2", "check haiku, jersey sonnet"]); assert.deepEqual(await look([""], {}, { jersey: "3" }), ["3", "check haiku, jersey sonnet, check sonnet"]);
    assert.deepEqual(await look(["2"], { jersey: "7" }, { jersey: "2" }), ["2", "check haiku, jersey sonnet, check sonnet"], "two readings that differ aren't trusted"); assert.deepEqual(await look(["4"], { real: false }, {}), ["4", "check haiku, check sonnet, jersey sonnet"]); assert.deepEqual(fs.readdirSync(dir), []);
  });

  await check("rate limits, overload and dropped connections only slow things down", async () => {
    const { asker, OverBudget, hopeless } = await import("../src/lib/model.ts"), { default: Anthropic } = await import("@anthropic-ai/sdk");
    const good = JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: "text", text: '{"ok":true}' }] }), bad = (type, details) => JSON.stringify({ type: "error", error: { type, message: "no", details } });
    let plan = [], busy = 0, peak = 0, seen = [];
    const s = http.createServer(async (q, r) => {
      peak = Math.max(peak, ++busy); const step = plan.shift() ?? 200, size = (await read(q)).length; seen.push({ at: Date.now(), step, size }); await new Promise((ok) => setTimeout(ok, 150)); busy--;
      if (step === "drop") return q.socket.destroy();
      if (step === 429) r.setHeader("retry-after", "2"); r.statusCode = step === "cap" ? 429 : step; r.setHeader("content-type", "application/json");
      r.end(step === 200 ? good : bad(step === 529 ? "overloaded_error" : "rate_limit_error", step === "cap" ? { error_code: "enforced_spend_limit_reached" } : undefined));
    });
    await new Promise((ok) => s.listen(0, "127.0.0.1", ok));
    try {
      const client = new Anthropic({ apiKey: "test", baseURL: `http://127.0.0.1:${s.address().port}`, maxRetries: 0 }), calls = [], spent = [], pic = { label: "0s", data: "A".repeat(3e6), w: 64, h: 64 };
      const free = { hold: () => (u) => { if (u) spent.push(...u); } }, a = { model: "claude-haiku-5-5", pics: [pic], prompt: "x", schema: {}, max: 100, effort: "low" }, ask = asker(free, { client, most: 4, onCall: (c) => calls.push(c) }), many = (ask, n) => Promise.all(Array.from({ length: n }, () => ask("scan", a)));
      assert.ok((await many(ask, 12)).every((r) => r.data.ok)); assert.equal(peak, 4, "four at once, never more"); assert.ok(seen.every((x) => x.size > 3e6)); assert.ok(calls.every((c) => c.wait >= 0.14 && c.mb > 3 && !c.retries));
      plan = [200, 429, 529, 500, "drop"]; seen = []; calls.length = 0; spent.length = 0;
      assert.ok((await many(asker(free, { client, most: 4, onCall: (c) => calls.push(c) }), 10)).every((r) => r.data.ok), "every request got its answer"); assert.equal(spent.length, 10, "and was paid for once"); assert.equal(calls.reduce((n, c) => n + c.retries, 0), 4);
      const hit = seen.find((x) => x.step === 429).at; assert.ok(!seen.some((x) => x.at > hit + 400 && x.at < hit + 2000), "nobody asks again before the time it gave");
      plan = ["cap"]; seen = []; await assert.rejects(ask("scan", a), hopeless); assert.equal(seen.length, 1, "a used-up account isn't asked again");
      // Room for one call at a time: the others wait for their turn instead of giving up. With nothing on its way, there's nothing to wait for.
      let held = 0; const tight = { hold: () => { if (held) throw new OverBudget(); held = 1; return () => { held = 0; }; } }; assert.ok((await many(asker(tight, { client, most: 4 }), 5)).every((r) => r.data.ok));
      await assert.rejects(asker({ hold: () => { throw new OverBudget(); } }, { client })("scan", a), OverBudget);
    } finally { s.closeAllConnections(); s.close(); }
  });
  await check("pictures are cut a few stretches at a time, while others are already on their way", async () => {
    const { scout } = await import("../src/lib/plays.ts"), { autoclipFor } = await import("../src/lib/sports.ts"), { cutsAtOnce, workers, atOnce } = await import("../src/lib/pool.ts"), cuts = [], dir = path.join(work, "lanes"); fs.mkdirSync(dir);
    process.env.TAPD_AUTOCLIP_CUTS = "2"; process.env.TAPD_AUTOCLIP_AT_ONCE = "5"; assert.deepEqual([cutsAtOnce(), atOnce(), workers()], [2, 5, 7]);
    let asking = 0, most = 0, during = false, done = 0; const film = { file: path.join(work, "game.mp4"), duration: 120, width: 640, height: 360, onCut: (n) => { cuts.push(n); done++; } };
    const see = (i) => scout({ film, dir, sport: autoclipFor("Basketball"), target: { mode: "scout", jersey: "", color: "white", roster: "" }, model: "claude-haiku-5-5", ask: async (stage, a) => { assert.equal(a.pics.length, 20); assert.equal(a.pics[0].label, `${i * 20}s`); most = Math.max(most, ++asking); if (done < 6) during = true; await new Promise((ok) => setTimeout(ok, 1500)); asking--; return { refused: false, data: { events: [] } }; } }, i * 20, i * 20 + 20);
    await Promise.all([0, 1, 2, 3, 4, 5].map(see)); assert.equal(cuts.length, 6); assert.ok(during, "the first is sent before the last is cut"); assert.ok(most > 2); assert.deepEqual(fs.readdirSync(dir), []); delete process.env.TAPD_AUTOCLIP_CUTS; delete process.env.TAPD_AUTOCLIP_AT_ONCE;
  });

  await check("a free throw is never a basket, and the other team's aren't listed", async () => {
    const { byScore, recheck, scout, toCheck } = await import("../src/lib/plays.ts"), { autoclipFor } = await import("../src/lib/sports.ts"), s = (free_throw, points, scored_by) => ({ free_throw, points, scored_by });
    for (const [labels, said, want, before] of [
      [["scoring"], s(false, "2", "scouted"), ["scoring"]], [["scoring", "fastbreak"], s(false, "3", "scouted"), ["scoring", "fastbreak"]], [["allowed"], s(false, "unseen", "unseen"), ["allowed"]], [["turnover"], s(false, "unseen", "unseen"), ["turnover"]],
      [["scoring"], s(true, "1", "scouted"), ["freethrow"]], [["scoring"], s(false, "1", "scouted"), ["freethrow"]], [["scoring"], s(true, "unseen", "unseen"), ["freethrow"]], [["allowed"], s(false, "1", "other"), []], [["allowed"], s(true, "unseen", "other"), []],
      [["freethrow"], s(true, "1", "scouted"), ["freethrow"]], [["freethrow"], s(true, "1", "other"), []], [["freethrow"], s(true, "0", "unseen"), []], [["scoring"], s(true, "2", "scouted"), ["scoring"]],
      [["allowed"], s(false, "unseen", "other"), [], "1"], [["allowed"], s(false, "2", "other"), ["allowed"], "1"], [["allowed"], {}, ["allowed"]]]) assert.deepEqual(byScore(labels, said, before), want, JSON.stringify([labels, said, before]));
    const dir = path.join(work, "line"); fs.mkdirSync(dir); const where = (ask) => ({ film: { file: path.join(work, "game.mp4"), duration: 120, width: 640, height: 360 }, dir, sport: autoclipFor("Basketball"), target: { mode: "scout", jersey: "", color: "white", roster: "" }, model: "claude-sonnet-5-6", ask });
    // The first look: both signs settle it, one sign asks for a second look, and a clear basket is left alone.
    const { found: f } = await scout(where(async (_, a) => { assert.match(a.prompt, /lined up along the sides of the lane/); return { refused: false, data: { events: [event(5, ["allowed"], s(true, "1", "other")), event(8, ["allowed"], s(false, "1", "other")), event(11, ["scoring"], s(true, "1", "scouted")), event(14, ["scoring"], { ...s(false, "2", "scouted"), jersey: "4" })] } }; }), 0, 20);
    assert.deepEqual(f.map((e) => [e.t, e.labels[0], e.confidence, e.points]), [[8, "allowed", 0.5, "1"], [11, "freethrow", 0.9, "1"], [14, "scoring", 0.9, "2"]]); assert.deepEqual(toCheck(f).map((e) => e.t), [8]);
    const again = async (e, said) => { const used = [], v = await recheck(where(async (_, a) => { used.push(a.model.split("-")[1]); return { refused: false, data: { real: true, seconds: 40, shot: "unknown", turnover: "", result: "", confidence: 0.9, jersey: "", note: "", ...no, ...said } }; }), "claude-haiku-5-5", { t: 40, jersey: "", note: "", ...e }); return [v.real, v.labels.join(), used.join()]; };
    assert.deepEqual(await again({ labels: ["allowed"], points: "1" }, { labels: ["allowed"], ...s(false, "unseen", "other") }), [false, "", "haiku,sonnet"]); assert.deepEqual(await again({ labels: ["freethrow"] }, { labels: ["freethrow"], ...s(true, "1", "other") }), [false, "", "haiku,sonnet"]);
    assert.deepEqual(await again({ labels: ["freethrow"] }, { labels: ["freethrow"], ...s(true, "1", "scouted") }), [true, "freethrow", "haiku"]); assert.deepEqual(await again({ labels: ["freethrow"] }, { labels: ["freethrow"], ...s(true, "unseen", "unseen") }), [true, "freethrow", "haiku,sonnet"], "without a scoreboard the stronger one decides");
  });
  // Made the way an iPhone records: 10-bit HEVC in a .mov, with a tag saying the picture is stored on its side.
  const hevc = ["-c:v", "libx265", "-preset", "ultrafast", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1", "-x265-params", "log-level=error:keyint=30", "-c:a", "aac"];
  await check("pictures come straight from an iPhone video, the same as from the converted one", async () => {
    const { check: closer, FilmGone, pace, readable, scan } = await import("../src/lib/plays.ts"), { autoclipFor } = await import("../src/lib/sports.ts"), dir = path.join(work, "early"); fs.mkdirSync(dir);
    ff("-f", "lavfi", "-i", "testsrc2=s=2048x1152:r=15:d=12", "-f", "lavfi", "-i", "sine=440:d=12", ...hevc, "side.mov"); ff("-display_rotation", "90", "-i", "side.mov", "-c", "copy", "-tag:v", "hvc1", "phone.mov");
    ff("-i", "phone.mov", "-vf", "scale='min(1920,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-g", "60", "phone.mp4"); const v = probe(path.join(work, "phone.mp4")).streams[0]; assert.ok(v.height > v.width, "upright");
    const size = { duration: 12, width: v.width, height: v.height }, from = path.join(work, "phone.mov"), to = path.join(work, "phone.mp4"), never = new Promise(() => {}); assert.ok(await readable({ file: from, ...size }, dir)); assert.ok(!(await readable({ file: from, ...size, duration: 0 }, dir)));
    fs.writeFileSync(path.join(work, "junk.mov"), Buffer.alloc(1e5, 7)); assert.ok(!(await readable({ file: path.join(work, "junk.mov"), ...size }, dir)));
    const pics = async (film) => { const got = [], w = { film, dir, sport: autoclipFor("Basketball"), target: { mode: "team", jersey: "", color: "white", roster: "" }, model: "claude-haiku-5-5", ask: async (_, a) => { got.push(...a.pics); return { refused: false, data: null }; } }; await pace(film); await scan(w, 0, 12); await closer(w, { t: 6, type: "three", confidence: 1, jersey: "", note: "", loc: { t: 5, x: 0.3, y: 0.7, conf: 1 } }); return got; };
    const a = await pics({ file: from, ...size, early: { file: from, ready: never } }), b = await pics({ file: to, ...size }); assert.ok(a.length > 30); assert.deepEqual(a.map((p) => [p.label, p.w, p.h]), b.map((p) => [p.label, p.w, p.h]));
    const raw = (p) => { fs.writeFileSync(path.join(work, "p.jpg"), Buffer.from(p.data, "base64")); return ff("-i", "p.jpg", "-vf", "scale=64:64,format=gray", "-f", "rawvideo", "-"); };
    for (const [i, p] of a.entries()) { const x = raw(p), y = raw(b[i]), off = x.reduce((n, c, k) => n + Math.abs(c - y[k]), 0) / x.length; assert.ok(off < 4, `${i} ${p.label} differs by ${off}`); }
    // An upload that stops being readable: it waits for the converted one. If there never is one, it stops.
    const bad = path.join(work, "junk.mov"), later = (f) => new Promise((ok) => setTimeout(ok, 500, f)), c = await pics({ file: bad, ...size, early: { file: bad, ready: later(to) } }); assert.deepEqual(c.map((p) => p.data), b.map((p) => p.data));
    const quiet = console.warn; console.warn = () => {}; try { await assert.rejects(pics({ file: bad, ...size, early: { file: bad, ready: later(null) } }), FilmGone); } finally { console.warn = quiet; } assert.deepEqual(fs.readdirSync(dir), []);
  });

  // Six minutes, so converting takes a while. Made before the server starts, since this script can't answer it meanwhile.
  ff("-stream_loop", "2", "-i", "game.mp4", "-vf", "scale=1280:720,noise=alls=14:allf=t", ...hevc, "iphone.mov");
  ff("-i", "game.mp4", "-t", "110", "-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8", "-an", "-f", "webm", "-live", "1", "nolength.webm");

  await start({ TAPD_VISION_URL: `http://127.0.0.1:${VISION}/`, TAPD_VISION_SECRET: SECRET });
  coach = await join("coach@example.com", "coach"); sql("UPDATE users SET plan='program'"); me = coach;
  team = (await call("/api/teams", "POST", { name: "Test Wolves", sport: "Basketball" })).id;
  p23 = (await call(`/api/teams/${team}/players`, "POST", { name: "Ana Ruiz", jersey: "23" })).id; p12 = (await call(`/api/teams/${team}/players`, "POST", { name: "Bo Tran", jersey: "12" })).id;

  await check("an upload with a jersey is searched by itself, and an email says when", async () => {
    game = await game1({ clip_mode: "player", target_jersey: "#23", target_color: "White" });
    const { game: g, tags } = await searched(game); assert.equal(g.ai_status, "done", g.ai_message); assert.equal(g.ai_message, "Found 3 plays."); assert.equal(tags.length, 0, "nothing is tagged until someone keeps it");
    const scans = asked.filter((a) => a.stage === "scan"), checks = asked.filter((a) => a.stage === "check");
    assert.deepEqual(scans.map((a) => a.from).sort((a, b) => a - b), [0, 90]); assert.ok(scans.every((a) => a.model === "claude-haiku-5-5" && !a.body.fallbacks)); assert.equal(checks.length, 4); assert.ok(checks.every((a) => a.model === "claude-sonnet-5-6" && a.body.fallbacks === "default"));
    // The picture labeled 60s really is the film at 60 seconds.
    const parts = scans.find((a) => a.from === 0).body.messages[0].content, i = parts.findIndex((p) => p.text === "60s"); fs.writeFileSync(path.join(work, "f.jpg"), Buffer.from(parts[i + 1].source.data, "base64"));
    assert.ok(Math.abs(luma("f.jpg", 0) - luma("game.mp4", 60.5)) < 1.2, "the label matches the picture");
    const got = await until(async () => mail, (m) => m.length > 0, "email"); assert.equal(got.length, 1, "one email, not two"); await until(async () => log, (l) => /time: pace \d+s, scan \d+s, check \d+s, track \d+s\..*cutting \d+s, uploading \d+s \(\d+ MB\), waiting for the AI \d+s\. 0 retries/.test(l), "the time each stage took"); assert.equal(got[0].subject, "Your plays are ready to review"); assert.ok(got[0].text.includes(`${base}/games/${game}/review`));
  });
  await check("plays seen twice are merged, mistakes dropped, and only the player's own are kept", async () => {
    const c = found(game); assert.deepEqual(c.map((x) => [x.t, x.type, x.status, x.review, x.player_id]), [[30, "finish", "checked", "", null], [50.5, "finish", "checked", "", p12], [60, "steal", "rejected", "", null], [95, "three", "checked", "keep", p23]]);
    assert.deepEqual([c[3].spot_by, c[3].loc_t, +c[3].loc_x.toFixed(3), +c[3].loc_y.toFixed(3)], ["auto", 93.5, 0.25, 0.667]); assert.equal(c[0].spot_by, "", "an unsure position isn't circled by itself");
    const [u] = sql("SELECT count(*) n, sum(usd) usd FROM ai_usage WHERE game_id=?", game); assert.equal(u.n, 6); assert.ok(Math.abs(u.usd - (2 * 0.0015 + 4 * 0.03)) < 1e-9, `cost ${u.usd}`);
  });
  await check("a tracking service that fails changes nothing, and gets the secret", async () => {
    assert.equal(seenBySecret.length, 2, "it stops asking after two failures"); assert.ok(seenBySecret.every((v) => v.key === `Bearer ${SECRET}` && v.url === "/track"));
    for (const f of ['name="clip"', 'name="t"', 'name="x"', 'name="y"', 'name="color"']) assert.ok(seenBySecret[0].form.includes(f), f);
  });
  await check("a game is searched once", async () => {
    const n = asked.length; assert.match((await call(`/api/games/${game}/detect`, "POST", { clip_mode: "team", target_color: "White" }, 409)).error, /already been searched/);
    assert.equal(asked.length, n); assert.equal((await call(`/api/games/${game}`)).game.clip_mode, "player");
  });
  await check("review: keep, drop, reassign and circle, and tags are made once", async () => {
    const [a, b, , d] = found(game), url = `/api/games/${game}/review`, tags = async () => (await call(`/api/games/${game}`)).tags;
    const page = await (await fetch(`${base}/games/${game}/review`)).text(); assert.match(page, /Ana Ruiz/); assert.equal(/.{0,40}(\$0\.\d|\busd\b).{0,40}/i.exec(page)?.[0], undefined, "costs never show");
    await call(`/api/candidates/${a.id}`, "PATCH", { review: "keep", player_id: p12 }); await call(`/api/candidates/${a.id}`, "PATCH", { player_id: "nobody" }, 400);
    await call(`/api/candidates/${a.id}`, "PATCH", { spot: { t: 5, x: 0.5, y: 0.5 } }, 400); await call(`/api/candidates/${a.id}`, "PATCH", { spot: { t: 28, x: 0.5, y: 0.4 } });
    await call(url, "PATCH", { ids: [b.id], review: "drop" });
    assert.equal((await call(url, "POST")).added, 2); assert.equal((await call(url, "POST")).added, 0); let t = await tags(); assert.equal(t.length, 2);
    assert.deepEqual(t.map((x) => [x.player_id, x.type, x.source, x.spot_t]), [[p12, "finish", "ai", 28], [p23, "three", "ai", 93.5]]);
    await call(`/api/candidates/${a.id}`, "PATCH", { review: "drop" }); await call(url, "POST"); t = await tags(); assert.deepEqual(t.map((x) => x.type), ["three"], "dropping it later takes its tag away");
    // Someone else can't read or change any of it.
    const other = await join("other@example.com", "coach"); await as(other, async () => { await call(`/api/candidates/${d.id}`, "PATCH", { review: "drop" }, 404); await call(url, "POST", undefined, 404); assert.equal((await fetch(`${base}/games/${game}/review`)).status, 404); });
  });
  await check("tagging by hand still works on a searched game", async () => {
    const { tag } = await call(`/api/games/${game}/tags`, "POST", { type: "finish", t: 40, player_id: p23 }); assert.deepEqual([tag.source, tag.start, tag.end, tag.spot_t], ["manual", 34, 42.5, null]);
    await call(`/api/games/${game}/review`, "POST"); assert.equal((await call(`/api/games/${game}`)).tags.length, 2, "building again leaves hand tags alone");
  });
  await check("reels stand still for a second and circle the player, in 16:9 and 9:16", async () => {
    const t = (await call(`/api/games/${game}`)).tags.find((x) => x.source === "ai"), url = `/api/players/${p23}/reels`, clips = [{ id: t.id, start: 92, end: 96 }], made = [];
    for (const b of [{ kind: "coach" }, { kind: "social", framing: "full" }]) made.push((await call(url, "POST", { ...b, clips })).id);
    for (const [i, id] of made.entries()) {
      const r = await until(async () => (await call(url)).reels.find((x) => x.id === id), (x) => ["ready", "failed"].includes(x.status), "reel"); assert.equal(r.status, "ready", r.error);
      const f = path.join(data, "reels", r.file), s = probe(f).streams, v = s.find((x) => x.codec_type === "video"), a = s.find((x) => x.codec_type === "audio"); assert.ok(Math.abs(v.duration - a.duration) < 0.1, "sound and picture end together");
      // The clip starts after the opening card, and its player is 1.5 seconds in.
      const from = i ? 2 : 2.5, mid = ring(f, from + 2); assert.equal(v.height > v.width, !!i); assert.ok(Math.abs(r.duration - (from + 4 + 1 + 2)) < 0.3, `length ${r.duration}`);
      assert.ok(mid, "there is a circle"); assert.ok(Math.abs(mid[0] - 0.25) < 0.04, `across ${mid}`); assert.ok(Math.abs(mid[1] - (i ? 0.5 + (0.667 - 0.5) * (607.5 / 1920) : 0.667)) < 0.04, `down ${mid}`);
      assert.equal(ring(f, from + 1), null, "no circle before"); assert.equal(ring(f, from + 3.5), null, "no circle after");
    }
  });
  await check("the spending limit stops a game and keeps what it found", async () => {
    const id = await game1({ clip_mode: "team", target_color: "Gold" }), { game: g } = await searched(id); assert.equal(g.ai_status, "done"); assert.match(g.ai_message, /Found 1 play\. Stopped early to stay within this game's limit/);
    assert.ok(!asked.some((a) => a.color === "gold" && a.stage === "check"), "no more calls once the money is gone"); assert.deepEqual(found(id).map((c) => c.status), ["unchecked"]);
  });

  let opp, book, scout1;
  await check("scouting works without a roster and keeps turnovers and missed fast breaks", async () => {
    vision = "up"; seenBySecret = [];
    const empty = (await call("/api/teams", "POST", { name: "No roster", sport: "Basketball" })).id;
    await call("/api/games", "POST", { team_id: empty, source: "upload", title: "x", clip_mode: "scout", target_color: "Red" }, 400); await call("/api/games", "POST", { team_id: empty, source: "upload", title: "x", clip_mode: "scout", opponent_name: "East" }, 400);
    scout1 = await game1({ team_id: empty, title: "East film", clip_mode: "scout", opponent_name: "East High", target_color: "Red" });
    const { game: g } = await searched(scout1); assert.equal(g.ai_status, "done", g.ai_message); opp = g.opponent_id; book = await call(`/api/opponents/${opp}`);
    assert.deepEqual(book.clips.map((c) => [c.t, c.labels.join("+"), c.shot, c.turnover, c.result, c.jersey]), [[20, "scoring", "three", "", "", "4"], [40, "turnover", "", "bad pass", "", ""], [60, "fastbreak", "", "", "missed", ""], [80, "scoring", "rim", "", "", "5"], [95, "freethrow", "", "", "", ""]]);
    const looks = (t) => asked.filter((a) => a.color === "red" && a.stage === "check" && a.body.messages[0].content.at(-1).text.includes(`near ${t}s`)).map((a) => a.model); assert.deepEqual(looks(60), ["claude-haiku-5-5"], "the small model settles it"); assert.deepEqual(looks(112), ["claude-haiku-5-5", "claude-sonnet-5-6"], "only the stronger one can throw a clip out");
    assert.equal(seenBySecret.length, 1); assert.ok(asked.some((a) => a.stage === "jersey" && a.model === "claude-haiku-5-5"), "the shirt number came from the tracking service's close-ups");
    assert.ok(book.clips.every((c) => c.end - c.start >= 8 && c.end - c.start <= 20 && c.start < c.t && c.end > c.t)); assert.ok(mail.some((m) => m.subject === "Your scouting clips are ready" && m.text.includes(`/scouting/${opp}`)));
  });
  const { topPlayers } = await import("../src/lib/scouting.ts"), top = () => topPlayers(book.clips).players.map((p) => [p.jersey, p.points]);
  await check("two games fill the same albums, and fixing a jersey updates Top players", async () => {
    const id = await game1({ title: "East again", clip_mode: "scout", opponent_id: opp, target_color: "Blue" }); await searched(id); book = await call(`/api/opponents/${opp}`);
    assert.equal(book.games.length, 2); assert.equal(book.clips.length, 6); assert.deepEqual(top(), [["4", 5], ["5", 2]]);
    const n = asked.length; await call(`/api/scout/${book.clips.find((c) => c.jersey === "5").id}`, "PATCH", { jersey: "4" }); book = await call(`/api/opponents/${opp}`); assert.deepEqual(top(), [["4", 7]]); assert.equal(asked.length, n, "a correction never calls the AI");
    for (const u of ["/scouting", `/scouting/${opp}`]) { const h = await (await fetch(base + u)).text(); assert.match(h, /East High/); assert.doesNotMatch(h, /\$0\.\d/); }
  });
  let album;
  await check("one clip sits in two albums, next to a play tagged by hand", async () => {
    album = (await call(`/api/opponents/${opp}/albums`, "POST", { name: "Press break" })).id; const two = (await call(`/api/opponents/${opp}/albums`, "POST", { name: "Film day" })).id, clip = book.clips[1].id;
    for (const a of [album, album, two]) await call(`/api/albums/${a}/clips`, "POST", { clip_id: clip });
    const hand = (await call(`/api/games/${game}`)).tags.find((t) => t.source === "manual"), { clip: added } = await call(`/api/albums/${album}/clips`, "POST", { tag_id: hand.id }); assert.equal(added.source, "manual");
    book = await call(`/api/opponents/${opp}`); assert.deepEqual(book.albums.map((a) => a.clips), [[clip, added.id], [clip]]);
    await call(`/api/albums/${album}`, "PATCH", { clips: [added.id, clip] }); assert.deepEqual((await call(`/api/opponents/${opp}`)).albums[0].clips, [added.id, clip]);
    await call(`/api/albums/${two}`, "DELETE"); assert.equal((await call(`/api/opponents/${opp}`)).clips.length, book.clips.length, "deleting an album keeps its clips");
    assert.deepEqual((await call(`/api/games/${game}`)).tags.find((t) => t.id === hand.id), hand, "the hand tag is untouched");
  });
  let video;
  await check("an album exports as one video in order", async () => {
    const [{ clips }] = (await call(`/api/opponents/${opp}`)).albums, cut = clips.map((id) => book.clips.find((c) => c.id === id)); await call(`/api/opponents/${opp}/exports`, "POST", { title: "x", clips: [] }, 400);
    video = (await call(`/api/opponents/${opp}/exports`, "POST", { title: "Press break", clips })).id;
    const x = await until(async () => (await call(`/api/opponents/${opp}`)).exports.find((e) => e.id === video), (e) => ["ready", "failed"].includes(e.status), "export"); assert.equal(x.status, "ready", x.error);
    const r = await fetch(`${base}/media/album/${video}?download`); assert.equal(r.status, 200); assert.match(r.headers.get("content-disposition"), /attachment/); fs.writeFileSync(path.join(work, "album.mp4"), Buffer.from(await r.arrayBuffer()));
    const s = probe(path.join(work, "album.mp4")).streams, len = cut.map((c) => c.end - c.start); assert.deepEqual([s[0].width, s[0].height], [1280, 720]); assert.ok(Math.abs(s[0].duration - len[0] - len[1]) < 0.15);
    assert.ok(Math.abs(luma("album.mp4", 1.5) - luma("game.mp4", cut[0].start + 1.5)) < 2.5); assert.ok(Math.abs(luma("album.mp4", len[0] + 1.5) - luma("game.mp4", cut[1].start + 1.5)) < 2.5);
  });
  await check("nobody else can open or change a coach's scouting", async () => {
    const other = await join("rival@example.com", "coach"), id = book.clips[0].id;
    for (const [who, want] of [[other, 404], ["", 401]]) await as(who, async () => {
      for (const [u, m, b] of [[`/api/opponents/${opp}`, "GET"], [`/api/opponents/${opp}`, "PATCH", { name: "Mine" }], [`/api/opponents/${opp}`, "DELETE"], [`/api/scout/${id}`, "PATCH", { jersey: "9" }], [`/api/scout/${id}`, "DELETE"], [`/api/albums/${album}`, "DELETE"], [`/api/albums/${album}/clips`, "POST", { clip_id: id }], [`/api/opponents/${opp}/exports`, "POST", { clips: [id] }], [`/api/exports/${video}`, "DELETE"]]) await call(u, m, b, want);
      assert.equal((await fetch(`${base}/media/album/${video}`)).status, want);
    });
    await as(other, async () => { assert.equal((await fetch(`${base}/scouting/${opp}`)).status, 404); assert.doesNotMatch(await (await fetch(`${base}/scouting`)).text(), /East High/);
      const mine = (await call("/api/opponents", "POST", { name: "Mine" })).id, a = (await call(`/api/opponents/${mine}/albums`, "POST", { name: "A" })).id; await call(`/api/albums/${a}/clips`, "POST", { clip_id: id }, 404); await call(`/api/opponents/${mine}/exports`, "POST", { clips: [id] }, 400); });
  });

  await check("a restart carries on from the last finished stretch, without the tracking service", async () => {
    let let_go; hold = new Promise((ok) => (let_go = ok));
    const id = await game1({ clip_mode: "player", target_jersey: "23", target_color: "Green" });
    await until(async () => sql("SELECT status FROM ai_jobs WHERE game_id=? AND stage='scan' ORDER BY idx", id), (j) => j[0]?.status === "done" && asked.some((a) => a.color === "green" && a.from === 90), "first stretch"); assert.equal(sql("SELECT status FROM ai_jobs WHERE game_id=? AND idx=1", id)[0].status, "todo");
    await stop(); hold = null; let_go(); await start({ TAPD_VISION_URL: "", TAPD_VISION_SECRET: "" });
    const { game: g } = await searched(id); assert.equal(g.ai_message, "Found 2 plays."); assert.equal(asked.filter((a) => a.color === "green" && a.stage === "scan" && a.from === 0).length, 1, "the finished part isn't paid for twice");
    assert.deepEqual(found(id).map((c) => [c.t, c.review]), [[15, "keep"], [105, "keep"]]); assert.ok(!fs.readdirSync(path.join(data, "tmp")).some((f) => f.startsWith("ai-")), "no frames left behind");
  });
  await check("the monthly limit refuses another game, which can still be tagged by hand", async () => {
    const n = asked.length, id = await game1({ clip_mode: "player", target_jersey: "23", target_color: "White" }), { game: g } = await until(() => call(`/api/games/${id}`), (r) => r.game.ai_message, "message");
    assert.equal(g.status, "ready"); assert.equal(g.ai_status, "idle"); assert.match(g.ai_message, /limit reached this month/); assert.match((await call(`/api/games/${id}/detect`, "POST", undefined, 409)).error, /limit reached/);
    assert.equal(asked.length, n); await call(`/api/games/${id}/tags`, "POST", { type: "three", t: 20, player_id: p23 }); await until(async () => mail, (m) => m.some((x) => x.subject === "Your game is ready to tag" && x.text.includes(id)), "the usual email");
  });
  await check("deleting an opponent takes its clips and videos, and leaves the games", async () => {
    await call(`/api/opponents/${opp}`, "DELETE"); assert.equal(sql("SELECT count(*) n FROM scout_clips")[0].n, 0); assert.deepEqual(fs.readdirSync(path.join(data, "albums")), []); assert.equal((await call(`/api/games/${scout1}`)).game.status, "ready");
  });

  await check("an iPhone upload is searched while it's converted, and survives a restart and a failed conversion", async () => {
    const phone = await join("phone@example.com", "coach"); sql("UPDATE users SET plan='program'"); await as(phone, async () => {
      const t = (await call("/api/teams", "POST", { name: "Phones", sport: "Basketball" })).id, add = (color, more) => call("/api/games", "POST", { team_id: t, source: "url", url: path.join(work, "iphone.mov"), title: `${color} film`, clip_mode: "team", target_color: color, ...more }).then((r) => r.id);
      const of = (c, stage) => asked.filter((a) => a.color === c && (!stage || a.stage === stage)), end = (id) => until(() => call(`/api/games/${id}`), (r) => r.game.status === "failed" || (r.game.status === "ready" && ["done", "failed"].includes(r.game.ai_status)), "both to end"), mine = (id) => mail.filter((m) => m.text.includes(id));
      // Sent as an upload, so Tapd's own copy has to be cleared away afterwards.
      const up = await add("Navy", { source: "upload", url: undefined }), body = fs.readFileSync(path.join(work, "iphone.mov")); assert.equal((await fetch(`${base}/api/games/${up}/file`, { method: "PUT", body })).status, 200);
      const { game: g } = await end(up); assert.equal(g.status, "ready", g.error); assert.equal(g.ai_message, "Found 2 plays."); assert.ok(of("navy", "scan").some((a) => a.status === "processing"), "the AI was asked before the video was converted"); assert.match(log, new RegExp(`${up}: searching while the video is converted`));
      const parts = of("navy", "scan").find((a) => a.from === 0).body.messages[0].content, i = parts.findIndex((p) => p.text === "60s"); fs.writeFileSync(path.join(work, "f.jpg"), Buffer.from(parts[i + 1].source.data, "base64")); const lit = [59.5, 60.5, 61.5].map((t) => Math.abs(luma("f.jpg", 0) - luma("iphone.mov", t))); assert.ok(lit[1] < 0.7 && lit[1] < lit[0] && lit[1] < lit[2], `the label matches the picture: ${lit}`);
      await until(async () => mine(up), (m) => m.length, "email"); await new Promise((ok) => setTimeout(ok, 500)); assert.deepEqual(mine(up).map((m) => m.subject), ["Your plays are ready to review"], "one email, once it can be watched"); await until(async () => fs.readdirSync(path.join(data, "tmp")), (f) => !f.some((x) => x.includes(up)), "the upload to be cleared away");
      // No length in the file, so it can't be placed in time until it's converted.
      const slow = await add("Navy", { url: path.join(work, "nolength.webm") }), n = asked.length; assert.equal((await end(slow)).game.ai_status, "done"); assert.ok(asked.slice(n).every((a) => a.status === "ready")); assert.match(log, new RegExp(`${slow}: this video has to be converted`));
      // The converted video can't be saved: what was found goes, and a new upload can start over.
      const bad = await add("Navy"); fs.mkdirSync(path.join(data, "games", `${bad}.mp4`)); const { game: b } = await end(bad); assert.deepEqual([b.status, b.ai_status, b.ai_message], ["failed", "idle", ""]); for (const x of ["ai_jobs", "ai_candidates", "ai_runs"]) assert.equal(sql(`SELECT count(*) n FROM ${x} WHERE game_id=?`, bad)[0].n, 0); fs.rmdirSync(path.join(data, "games", `${bad}.mp4`));
      // The server stops while both are going.
      let let_go; hold = new Promise((ok) => (let_go = ok)); const cut = await add("Purple"); await until(async () => sql("SELECT status FROM ai_jobs WHERE game_id=? AND stage='scan' ORDER BY idx", cut), (j) => j[1]?.status === "done", "short stretch"); assert.equal(sql("SELECT status FROM games WHERE id=?", cut)[0].status, "processing");
      await stop(); hold = null; let_go(); await start({ TAPD_VISION_URL: "", TAPD_VISION_SECRET: "" }); const { game: c } = await end(cut); assert.deepEqual([c.status, c.ai_message], ["ready", "Found 2 plays."]); assert.equal(of("purple", "scan").filter((a) => a.from === 63).length, 1, "the finished part isn't paid for twice");
      await until(async () => mine(cut), (m) => m.length, "email"); assert.equal(mine(cut).length, 1);
    });
  });

  await check("the evaluation command counts hits, misses and extras, and won't run without a key", async () => {
    const run = (args, more) => promisify(execFile)(process.execPath, ["--disable-warning=ExperimentalWarning", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/eval-autoclip.mjs", ...args], { cwd: root, env: { ...env, ...more } });
    const write = (f, v) => { fs.writeFileSync(path.join(work, f), JSON.stringify(v)); return path.join(work, f); }, result = (f) => JSON.parse(fs.readFileSync(path.join(work, f), "utf8")).results, video = ["--video", path.join(work, "game.mp4")];
    const tags = write("tags.json", [{ t: 94, type: "three", jersey: "23" }, { t: "0:31", type: "finish" }, { t: 70, type: "block", jersey: "23" }]), args = [...video, "--tags", tags, "--target-jersey", "23", "--target-color", "white", "--minutes", "2", "--out", path.join(work, "eval.json")];
    await assert.rejects(run(args, { ANTHROPIC_API_KEY: "" }), /needs an Anthropic key/); const n = asked.length; await assert.rejects(run(args), /Add --yes/); assert.equal(asked.length, n, "nothing is sent before a yes");
    const { stdout } = await run([...args, "--yes"]); assert.match(stdout, /Estimated maximum cost: \$/); assert.match(stdout, /cost per hour/); assert.match(stdout, /AI wait/); assert.match(stdout, /full 2-minute video at 100 Mbit\/s: [\d.]+ minutes/);
    const r = result("eval.json"); assert.deepEqual(Object.keys(r), ["haiku", "hybrid"]); assert.deepEqual([r.hybrid.found, r.hybrid.missed, r.hybrid.extra], [2, 1, 0]); assert.deepEqual(r.hybrid.jersey, { right: 1, of: 1 }); assert.ok(Math.abs(r.hybrid.cost.usd - 0.123) < 1e-6, `${r.hybrid.cost.usd}`); assert.ok(r.haiku.cost.usd < 0.02);
    assert.equal(asked.slice(n).filter((a) => a.stage === "scan").length, 2, "both share one first look");
    const s = write("scout.json", [{ t: 21, labels: ["scoring"], shot: "three", jersey: "4" }, { t: 60, label: "fastbreak" }, { t: 100, type: "turnover" }]); await run([...video, "--mode", "scout", "--tags", s, "--target-color", "red", "--minutes", "2", "--yes", "--out", path.join(work, "scout-eval.json")]);
    const c = result("scout-eval.json").hybrid; assert.equal(c.events.find((e) => e.t === 80).jersey, "5"); assert.deepEqual([c.categories.scoring, c.categories.fastbreak, c.categories.turnover], [{ found: 1, missed: 0, extra: 1 }, { found: 1, missed: 0, extra: 0 }, { found: 0, missed: 1, extra: 1 }]); assert.deepEqual([c.shot, c.jersey], [{ right: 1, of: 1 }, { right: 1, of: 1 }]);
  });
  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error("\nFAILED:", e.message, e.stack?.split("\n").find((l) => l.includes("e2e-autoclip")), "\n--- server log ---\n", log.slice(-2500)); process.exitCode = 1;
} finally { server?.kill(); for (const s of [ai, tracker]) { s.close(); s.closeAllConnections(); } }
