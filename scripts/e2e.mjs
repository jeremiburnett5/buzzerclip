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
const ff = (...a) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...a], { cwd: work, maxBuffer: 2 ** 28, stdio: ["ignore", "pipe", "inherit"] });
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f]));
// Average brightness of one frame. The test film gets brighter by 2 per second, so this reads back the source time.
const luma = (f, t) => { const b = ff("-ss", String(t), "-i", f, "-frames:v", "1", "-vf", "scale=8:8,format=gray", "-f", "rawvideo", "-"); return b.reduce((x, y) => x + y, 0) / b.length; };
/** True when a patch is the orange used on the cards. */
const orange = (f, t, crop) => { const [r, g, b] = ff("-ss", String(t), "-i", f, "-frames:v", "1", "-vf", `crop=${crop},scale=1:1:flags=area,format=rgb24`, "-f", "rawvideo", "-"); return r > 220 && g > 40 && g < 120 && b < 80; };
const film = (out, ...codec) => ff("-f", "lavfi", "-i", "color=black:s=640x360:r=30:d=100,format=gray,geq=lum='20+2*floor(T)',format=yuv420p",
  "-f", "lavfi", "-i", "sine=440:d=100", "-shortest", ...codec, out);

// Every request to the app carries the current account's cookie, unless it's sent as someone else.
const web = globalThis.fetch;
let me = "";
globalThis.fetch = async (u, o = {}) => {
  const opts = String(u).startsWith(base) ? { ...o, headers: { ...(me && { cookie: me }), ...o.headers } } : o;
  try { return await web(u, opts); }
  catch (e) { if (!String(u).startsWith(base)) throw e; await new Promise((r) => setTimeout(r, 250)); return web(u, opts); }
};
const as = async (who, work) => { const was = me; me = who; try { return await work(); } finally { me = was; } };
const post = (url, body) => web(base + url, { method: "POST", body: JSON.stringify(body) });
const cookieOf = (r) => r.headers.get("set-cookie")?.split(";")[0] ?? "";
const join = async (email, role = "player", more = {}) => { const r = await post("/api/auth/signup", { name: "Test Person", email, password: "correct horse", role, ...more }); assert.equal(r.status, 200, await r.clone().text()); return cookieOf(r); };
const sql = (q, ...p) => { const d = new Database(path.join(work, "data/buzzerclip.db")); try { const s = d.prepare(q); return s.reader ? s.all(...p) : s.run(...p); } finally { d.close(); } };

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
  s.setHeader("content-type", "application/json");
  s.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify({ players: [{ jersey: "#4", name: "Hill, Jalen", position: "pg", height: "6-2" }] }) }] }));
}); }).listen(AI);

// A stand-in for Stripe that remembers what was asked for. Tests change `shop` to act out payments.
const PAY = 3196, shop = { sessions: {}, subs: {}, events: {}, asked: [], refunds: [], mail: [], broken: false };
const till = http.createServer((q, s) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => {
  const f = Object.fromEntries(new URLSearchParams(b)), [, , kind, a, id] = q.url.split("?")[0].split("/"), send = (o) => { s.statusCode = o ? 200 : 404; s.setHeader("content-type", "application/json"); s.end(JSON.stringify(o ?? { error: { type: "invalid_request_error", code: "resource_missing", message: "No such thing" } })); };
  if (q.url === "/emails") { shop.mail.push({ ...JSON.parse(b), key: q.headers.authorization }); return send({ id: "mail_1" }); }
  if (kind === "refunds") { if (shop.broken) return send(null); shop.refunds.push({ ...f, again: q.headers["idempotency-key"] }); return send({ id: "re_1", object: "refund", status: "succeeded" }); }
  if (kind === "invoices") return send({ id: a, object: "invoice", payments: { object: "list", data: [{ status: "paid", payment: { type: "payment_intent", payment_intent: `pi_${a}` } }] } });
  if (q.method === "DELETE" && kind === "subscriptions") { shop.subs[a].status = "canceled"; return send(shop.subs[a]); }
  if (q.method === "POST" && kind === "checkout") {
    const n = `cs_test_${Object.keys(shop.sessions).length + 1}`; shop.asked.push(f);
    const metadata = Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v]));
    return send(shop.sessions[n] = { id: n, object: "checkout.session", url: `https://checkout.stripe.test/${n}`, status: "open", payment_status: "unpaid", client_reference_id: f.client_reference_id, metadata, amount_total: Number(f["line_items[0][price_data][unit_amount]"]), customer: f.customer ?? `cus_${n}`, subscription: null, mode: f.mode, payment_intent: f.mode === "payment" ? `pi_${n}` : null, invoice: f.mode === "payment" ? null : `in_${n}` });
  }
  if (q.method === "POST" && kind === "billing_portal") return send({ id: "bps_1", object: "billing_portal.session", url: `https://billing.stripe.test/${f.customer}` });
  send(kind === "checkout" ? shop.sessions[id] : kind === "subscriptions" ? shop.subs[a] : kind === "events" ? shop.events[a] : null);
}); }).listen(PAY);
const HOOK = "whsec_test_only";
const { default: Stripe } = await import("stripe");
const hook = (event, { secret = HOOK, at = base } = {}) => { const payload = JSON.stringify({ id: "evt_1", object: "event", ...event }); return web(`${at}/api/billing/webhook`, { method: "POST", body: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret }) } }); };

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
  env: { ...process.env, BUZZERCLIP_DATA_DIR: path.join(work, "data"), ANTHROPIC_API_KEY: "test", TAPD_AUTOCLIP: "", ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI}`, TAPD_LOCAL_FILES: "1", READ_ONLY_DEMO: "", TAPD_DEMO: "", TAPD_DEV_UNLOCK: "1", SESSION_SECRET: "e2e", NEXT_PUBLIC_APP_URL: base, MAX_UPLOAD_MB: "", RESEND_API_KEY: "re_test", RESEND_FROM_EMAIL: "Tapd <hi@example.com>", RESEND_API_BASE: `http://127.0.0.1:${PAY}`, TAPD_FOLLOWUP_EVERY_MS: "1500",
    STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: HOOK, STRIPE_API_BASE: `http://127.0.0.1:${PAY}` } });
let log = ""; server.stdout.on("data", (d) => (log += d)); server.stderr.on("data", (d) => (log += d));

// A folder with someone's own team in it, which the public demo must refuse.
fs.mkdirSync(path.join(work, "real"));
const real = new Database(path.join(work, "real/tapd.db")); real.exec("CREATE TABLE teams (id TEXT); INSERT INTO teams VALUES ('mine')"); real.close();

// The seed uses its own folder and takes a while, so it runs alongside the other checks.
const seed = async (to = "demo") => (await promisify(execFile)(process.execPath, ["scripts/seed-demo.mjs"], { cwd: root, env: { ...process.env, TAPD_DATA_DIR: path.join(work, to), TAPD_BASE_URL: "https://demo.example.com/" } })).stdout;
const seeded = seed(); seeded.catch(() => {});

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
    const [tag] = sql("SELECT * FROM tags WHERE game_id='og'"); assert.equal(tag.type, "finish"); assert.equal(tag.player_id, "op");
    // Made before accounts existed, so it has no owner: private film stays closed, and the link already shared keeps working.
    await call("/api/games/og", "GET", undefined, 401); assert.equal((await fetch(`${base}/media/game/og`)).status, 404);
    const r = await fetch(`${base}/player/op`); assert.equal(r.status, 200); assert.match(r.url, /\/p\/jose-old-timer-[a-z2-9]{6}$/);
  });
  let coach;
  await check("accounts: signing up, in and out, and what a cookie is worth", async () => {
    const good = { name: "Pat Lee", email: "Pat@Example.com ", password: "correct horse", role: "coach" };
    for (const bad of [{ name: "" }, { email: "nope" }, { password: "short" }, { role: "admin" }]) assert.equal((await post("/api/auth/signup", { ...good, ...bad })).status, 400, JSON.stringify(bad));
    const r = await post("/api/auth/signup", good), set = r.headers.get("set-cookie"); assert.equal(r.status, 200); assert.match(set, /HttpOnly/i); assert.match(set, /SameSite=lax/i); assert.doesNotMatch(set, /Secure/i);
    assert.match((await web(`${base}/api/auth/login`, { method: "POST", headers: { "x-forwarded-proto": "https" }, body: JSON.stringify({ email: "pat@example.com", password: "correct horse" }) })).headers.get("set-cookie"), /Secure/i);
    const [u] = sql("SELECT * FROM users"); assert.equal(u.email, "pat@example.com"); assert.equal(u.plan, "free"); assert.match(u.passwordHash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.equal((await post("/api/auth/signup", { ...good, email: "pat@example.com" })).status, 409);
    await join("ad@example.com", "player", { utm: { utm_source: "fb", utm_campaign: "fall", junk: "x" } });
    { const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); assert.deepEqual(d.prepare("SELECT utm FROM users WHERE email IN ('ad@example.com','pat@example.com') ORDER BY email").all().map((x) => x.utm), ['{"utm_source":"fb","utm_campaign":"fall"}', ""]); d.close(); }
    coach = cookieOf(r); assert.ok(!sql("SELECT id FROM sessions").some((s) => coach.includes(s.id)), "the stored id is not the cookie");
    const bold = await post("/api/auth/signup", { ...good, email: "bold@example.com", plan: "program", gameCredits: 9 }); assert.equal(bold.status, 200); assert.deepEqual(sql("SELECT plan, gameCredits FROM users WHERE email='bold@example.com'"), [{ plan: "free", gameCredits: 0 }]);
    const enter = async (c) => (await web(`${base}/dashboard`, { redirect: "manual", headers: { cookie: c } })).status;
    assert.equal(await enter(coach), 200); for (const c of ["", "tapd_session=x.y", coach.slice(0, -2) + "zz", coach.replace("=", "=a")]) assert.equal(await enter(c), 307, c);
    assert.equal((await post("/api/auth/login", { email: "pat@example.com", password: "wrong horse" })).status, 401); assert.equal((await post("/api/auth/login", { email: "nobody@example.com", password: "x" })).status, 401);
    const again = cookieOf(await post("/api/auth/login", { email: " PAT@example.com", password: "correct horse" })); assert.equal(await enter(again), 200);
    await as(again, () => call("/api/auth/logout", "POST")); assert.equal(await enter(again), 307, "a signed-out cookie is dead"); assert.equal(await enter(coach), 200);
    await join("locked@example.com"); for (let i = 0; i < 10; i++) await post("/api/auth/login", { email: "locked@example.com", password: "bad" }); assert.equal((await post("/api/auth/login", { email: "locked@example.com", password: "correct horse" })).status, 429);
    const { safeNext } = await import("../src/lib/plans.ts"); for (const x of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "/\t/evil.com", undefined]) assert.equal(safeNext(x), "/dashboard", String(x)); assert.equal(safeNext("/athlete?new"), "/athlete?new");
    for (const [page, says] of [["/signup?plan=athlete&interval=month", /\$19\/mo/], ["/signup?role=coach", /aria-pressed="true"[^>]*>(?:<span[^>]*><\/span>)?Coach/], ["/login", /Sign In/]]) { const p = await web(base + page), t = (await p.text()).replace(/<!-- -->/g, ""); assert.equal(p.status, 200); assert.match(t, says, page); }
    // The rest of the run is this coach, on a plan that covers everything.
    sql("UPDATE users SET plan='program' WHERE email='pat@example.com'"); me = coach;
  });
  await check("contact details and photos are checked and saved", async () => {
    const kai = { name: "Kai Moss", jersey: "8", email: "parent@example.com", phone: "(804) 555-0108", instagram: "https://www.instagram.com/kai.moss/?hl=en", tiktok: "@kaimoss", hs_coach: "Coach Lee", hs_coach_contact: "lee@example.com" };
    const { id: t } = await call("/api/teams", "POST", { name: "Photo Team", sport: "Basketball" });
    for (const bad of [{ email: "nope" }, { phone: "call me" }, { instagram: "a b!" }]) await call(`/api/teams/${t}/players`, "POST", { ...kai, ...bad }, 400);
    const { id } = await call(`/api/teams/${t}/players`, "POST", kai), row = () => { const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); const r = d.prepare("SELECT * FROM players WHERE id=?").get(id); d.close(); return r; };
    assert.deepEqual([row().instagram, row().tiktok, row().photo], ["kai.moss", "kaimoss", 0]);
    await call(`/api/players/${id}`, "PATCH", { ...kai, aau_coach: "Coach Diaz" }); assert.equal(row().aau_coach, "Coach Diaz"); assert.equal(row().email, "parent@example.com");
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
  await check("early access saves the sport, side and person once, and any sport typed in", async () => {
    const ask = { email: " Mom@Example.com ", sport: "lacrosse", side: "girls", who: "coach", utm: { utm_source: "ig", other: "x" } };
    await call("/api/waitlist", "POST", ask); await call("/api/waitlist", "POST", { ...ask, email: "mom@example.com", who: "parent" }); await call("/api/waitlist", "POST", { ...ask, side: "boys" });
    await call("/api/waitlist", "POST", { typed: " Curling " }); await call("/api/waitlist", "POST", { typed: "Rowing", email: "nope" }, 400);
    for (const bad of [{ email: "mom" }, { sport: "chess" }, { side: "both" }, { who: "" }, { email: "" }]) await call("/api/waitlist", "POST", { ...ask, ...bad }, 400);
    const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); assert.deepEqual(d.prepare("SELECT email, sport, side, who, typed, utm FROM early_access ORDER BY typed, side").all().map(Object.values), [["mom@example.com", "lacrosse", "boys", "coach", 0, '{"utm_source":"ig"}'], ["mom@example.com", "lacrosse", "girls", "parent", 0, '{"utm_source":"ig"}'], ["", "Curling", "", "", 1, ""]]); d.close();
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
    const want = ["4|Jalen Hill|PG|6'2\"", "12|Jordan Brooks|SG|6'4\""];
    for (const t of [`Varsity Roster\n#4 Jalen Hill PG 6'2"\n12 Jordan Brooks - SG - 6'4"`, `4\tJalen Hill\tPG\t6-2\r\n12\tJordan Brooks\tSG\t6-4`, `4, Jalen Hill, PG, 6’2”\n12, Jordan Brooks, SG, 6 ft 4 in`,
      `4\nJalen Hill\nSr. • PG • 6'2"\n12\nJordan Brooks\nJr. • SG • 6'4"`, `#\tAthlete Name\tGrade\tPosition\tHeight\tWeight\n4\tJalen Hill (V)\tSr.\tPG\t6'2"\t180 lbs\n12\tJordan Brooks\tJr.\tSG\t6'4"\t`,
      `\ufeff"First Name","Last Name","Jersey","Position","Height"\n"Jalen","Hill","04","PG","6'2"""\n"Jordan","Brooks","12","SG","4-Jun"`, `Number,Name,Pos,Ht\n4,"Hill, Jalen",PG,74\n12,"Brooks, Jordan",SG,76`]) assert.deepEqual(read(t), want, t);
    assert.deepEqual(read(`#23 D'Andre Hill Jr. PF 6'7"\n00 Mike Smith-Jones G/F 6'3 180 lbs\n5 Ty C Brown Point Guard 5'11`), [`23|D'Andre Hill Jr.|PF|6'7"`, `00|Mike Smith-Jones|Guard|6'3"`, `5|Ty C Brown|PG|5'11"`]);
    assert.deepEqual(parseRoster("Coach: Bob Jones\n#4 Al Lee").skipped, ["Coach: Bob Jones"]);
    const r = (jersey, name = "A B") => ({ jersey, name, position: "", height: "" });
    assert.deepEqual(checkRoster([r("4"), r("5"), r("5"), r(""), r("9", "")], ["4"]).map(Boolean), [true, true, true, true, true]); assert.deepEqual(checkRoster([r("0"), r("00")], []), ["", ""]);
  });
  await check("whole roster saves at once, or not at all", async () => {
    const t = (await call("/api/teams", "POST", { name: "JV" })).id, on = () => { const d = new Database(path.join(work, "data/buzzerclip.db"), { readonly: true }); const x = d.prepare("SELECT jersey, name, slug FROM players WHERE team_id=? ORDER BY jersey").all(t); d.close(); return x; };
    const a = { jersey: "4", name: "Jalen Hill", position: "PG", height: `6'2"` }, b = { jersey: "12", name: "Jordan Brooks" }, u = `/api/teams/${t}/roster`;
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
    assert.ok(Math.abs(r.duration - (2.5 + 5 + 10 + 2)) < 0.1, `length ${r.duration}`);
    assert.ok(Math.abs(v.duration - a.duration) < 0.1, `sound drift ${v.duration} ${a.duration}`);
    for (const [at, src] of [[3, 26.5], [7, 30.5], [8, 53.5], [17, 62.5]]) {
      const got = luma(f, at), ref = luma("game.mp4", src);
      assert.ok(Math.abs(got - ref) < 2.5, `reel ${at}s should show game ${src}s: ${got} vs ${ref}`);
    }
    // The orange bar is on both cards and nowhere else.
    for (const [at, y, want] of [[1, 315, true], [18.5, 272, true], [8, 315, false], [8, 272, false]]) assert.equal(orange(f, at, `60:3:110:${y}`), want, `card at ${at}s`);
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
      assert.ok(Math.abs(r.duration - 14.02) < 0.1, `length ${r.duration}`); assert.ok(Math.abs(v.duration - a.duration) < 0.1, "sound drift");
      ff("-v", "error", "-xerror", "-i", f, "-f", "null", "-");
      // Mid-frame shows the trimmed source moment. Only Full Court is darker above and below the film.
      for (const [at, src] of [[3, 59], [4.8, 60.8], [5.5, 24.5], [11.5, 30.5]]) { const got = band(f, at, "600:300:240:810"), ref = luma("game.mp4", src); assert.ok(Math.abs(got - ref) < 3, `${at}s should show ${src}s: ${got} vs ${ref}`); }
      const edge = band(f, 3, "600:60:240:560"), mid = band(f, 3, "600:300:240:810"); if (i) assert.ok(Math.abs(edge - mid) < 3, "zoomed fills the frame"); else assert.ok(mid - edge > 20, `full court has a darker backdrop: ${mid} ${edge}`);
      assert.ok(band(f, 3, "4:4:60:320") < 250 && [...ff("-ss", "3", "-i", f, "-frames:v", "1", "-vf", "crop=900:120:90:280,format=gray", "-f", "rawvideo", "-")].some((x) => x > 230), "the play label is drawn");
    }
    assert.deepEqual((await call(`/api/games/${game}`)).tags, before);
    const { id: out } = await call(url, "POST", { kind: "social", clips: [{ id: tags.big.id, start: -5, end: 2 }, { id: tags.score.id, start: 98, end: 9999 }] });
    const far = await reelDone(p7, out); assert.equal(far.status, "ready", far.error); assert.ok(Math.abs(far.duration - 8) < 0.15, `times outside the film are pulled in: ${far.duration}`);
    const bad = [{ clips: [] }, { clips: [null] }, { clips: [{ id: "nope" }] }, { clips: [{ id: tags.big.id, start: "x" }] }, { clips: [{ id: tags.big.id, start: 60, end: 60.5 }] }, { framing: "wide" }, { transition: "spin" }, { labels: "yes" }, { music: { track: "nope" } }, { music: { track: "song" } }, { music: { track: "tip-off", volume: 101 } }, { music: { track: "tip-off", game: "loud" } }];
    for (const b of bad) await call(url, "POST", { kind: "social", ...b }, 400);
  });
  await check("social reel from a plain list of plays", async () => {
    const { id } = await call(`/api/players/${p7}/reels`, "POST", { kind: "social", tags: [tags.big.id, tags.score.id] });
    const r = await reelDone(p7, id); assert.equal(r.status, "ready", r.error);
    const f = path.join(work, "data/reels", r.file), v = probe(f).streams.find((s) => s.codec_type === "video");
    assert.deepEqual([v.width, v.height], [1080, 1920]); assert.ok(Math.abs(r.duration - 19) < 0.2);
    fs.copyFileSync(f, path.join(work, "social.mp4"));
    const d = await fetch(`${base}/media/reel/${id}?download`); assert.match(d.headers.get("content-disposition"), /attachment/); await d.arrayBuffer();
  });
  await check("9:16 with intro, end card, flash cuts and a bundled beat", async () => {
    const url = `/api/players/${p7}/reels`, clips = [{ id: tags.big.id, start: 57, end: 61 }, { id: tags.score.id, start: 26, end: 30 }];
    const { beats } = await call(`/api/players/${p7}/clips?kind=social`); assert.ok(beats.length >= 5);
    for (const b of beats) { const r = await fetch(`${base}/audio/beats/${b.file}`), size = (await r.arrayBuffer()).byteLength; assert.equal(r.status, 200); assert.ok(size > 200_000 && b.title && b.vibe && b.bpm, b.id); }
    // A song of their own: a 1000 Hz tone, shorter than the reel so it has to repeat.
    ff("-f", "lavfi", "-i", "sine=1000:d=3", "song.wav");
    const song = (body) => fetch(`${base}/api/players/${p7}/song?name=My%20Song.wav`, { method: "PUT", body });
    assert.equal((await song("not a song")).status, 400); assert.deepEqual(await (await song(fs.readFileSync(path.join(work, "song.wav")))).json(), { title: "My Song" });
    const kept = await fetch(`${base}/media/song/${p7}`); assert.equal(kept.status, 200); await kept.arrayBuffer(); assert.equal((await as("", () => fetch(`${base}/media/song/${p7}`))).status, 401, "a song is only for its owner");
    const make = async (more) => { const r = await reelDone(p7, (await call(url, "POST", { kind: "social", clips, ...more })).id); assert.equal(r.status, "ready", r.error); return { ...r, path: path.join(work, "data/reels", r.file) }; };
    const [plain, beat, own] = await Promise.all([make({ transition: "cut" }), make({ transition: "flash", music: { track: "tip-off", volume: 80, game: "off" } }), make({ transition: "fade", music: { track: "song", volume: 100, game: "low" } })]);
    // Loudness of one stretch in dB, after a filter.
    const loud = (f, from, len, af = "anull") => { const b = ff("-ss", String(from), "-t", String(len), "-i", f, "-vn", "-af", af, "-ac", "1", "-f", "f32le", "-"), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return 20 * Math.log10(Math.sqrt(x.reduce((n, v) => n + v * v, 0) / x.length) + 1e-9); };
    const tone = (hz) => `bandpass=f=${hz}:width_type=h:w=20,bandpass=f=${hz}:width_type=h:w=20`;
    for (const r of [plain, beat, own]) {
      const s = probe(r.path).streams, v = s.find((x) => x.codec_type === "video"), a = s.find((x) => x.codec_type === "audio");
      assert.deepEqual([v.width, v.height], [1080, 1920]); assert.ok(Math.abs(r.duration - 12) < 0.1, `${r.duration}`); assert.ok(Math.abs(v.duration - a.duration) < 0.1, "sound drift"); ff("-v", "error", "-xerror", "-i", r.path, "-f", "null", "-");
      assert.ok(orange(r.path, 1, "100:8:120:1015"), "intro card"); assert.ok(orange(r.path, 11, "100:8:120:855"), "end card"); assert.ok(!orange(r.path, 4, "100:8:120:1015"));
    }
    assert.ok(loud(plain.path, 0.2, 1.4) < -80 && loud(plain.path, 3, 6) > -40, "without music, the cards are silent and the game isn't");
    assert.ok(loud(beat.path, 3, 6) > -30, "the beat is there"); assert.ok(loud(beat.path, 0, 0.1) < loud(beat.path, 1, 1) - 12, "fades in"); assert.ok(loud(beat.path, 11.85, 0.12) < loud(beat.path, 8, 2) - 12, "fades out");
    const game = (f) => loud(f, 3, 6, tone(440)), mine = (at) => loud(own.path, at, 0.5, tone(1000));
    assert.ok(game(own.path) < game(plain.path) - 6 && game(own.path) > game(plain.path) - 13, `game sound turned down: ${game(own.path)} ${game(plain.path)}`);
    for (const at of [2, 4, 7, 9]) assert.ok(Math.abs(mine(at) - mine(5)) < 1.5, `the song repeats without a gap at ${at}s`);
    // The join lands on the same frame in all three: white, black, or straight through.
    const [lp, lb, lo] = [plain, beat, own].map((r) => luma(r.path, 5.97)); assert.ok(lb > lp + 20 && lo < lp - 20, `joins: ${lp} ${lb} ${lo}`);
    assert.equal((await fetch(`${base}/api/players/${p7}/song`, { method: "DELETE" })).status, 200); assert.equal((await fetch(`${base}/media/song/${p7}`)).status, 404);
  });
  await check("a big upload goes in pieces and carries on after a drop", async () => {
    const film = fs.readFileSync(path.join(work, "game.mp4")), size = film.length, third = Math.floor(size / 3);
    const { id } = await call("/api/games", "POST", { team_id: team, source: "upload", title: "In pieces" }), at = (key = "a.mp4|1", n = size) => `${base}/api/games/${id}/file?size=${n}&key=${encodeURIComponent(key)}`;
    const have = async (key) => (await (await fetch(at(key))).json()), put = (offset, body, u = at(), more) => fetch(`${u}&offset=${offset}`, { method: "PUT", body, ...more }), says = async (r, want = 200) => { const j = await r.json(); assert.equal(r.status, want, JSON.stringify(j)); return j; };
    assert.deepEqual(await have(), { received: 0, done: false, error: null });
    assert.deepEqual(await says(await put(0, film.subarray(0, third))), { received: third, done: false });
    assert.deepEqual(await says(await put(third * 2, film.subarray(third * 2))), { received: third, done: false }, "a piece from too far ahead is not written");
    assert.equal((await have("other.mp4|2")).received, 0, "a different film starts over");
    // The connection drops partway through the second piece. What made it is kept.
    const stop = new AbortController(), half = film.subarray(third, third + Math.floor(third / 2)); let fed = false;
    const lost = put(third, new ReadableStream({ pull(s) { if (!fed) { fed = true; s.enqueue(half); } } }), at(), { duplex: "half", signal: stop.signal }).catch(() => null);
    const got = await until(async () => (await have()).received, (n) => n > third, "part of a piece"); stop.abort(); await lost; assert.ok(got <= third + half.length);
    const now = await until(async () => (await have()).received, (n) => n > third && n <= third + half.length, "the drop");
    // Sent twice, as when the answer got lost: the second one writes over the first.
    await says(await put(now, film.subarray(now, third * 2))); assert.equal((await says(await put(now, film.subarray(now, third * 2)))).received, third * 2);
    for (const [r, want] of [[await put(size, "x"), 400], [await put(0, "x", at("big", 9 * 2 ** 30)), 413], [await put(0, "x", at("a", "abc")), 400]]) await says(r, want);
    assert.deepEqual(await says(await put(third * 2, film.subarray(third * 2))), { received: size, done: true });
    const { game: g } = await settled(id); assert.equal(g.status, "ready", g.error); assert.ok(Math.abs(g.duration - 100) < 0.5);
    for (const t of [5, 50, 95]) assert.ok(Math.abs(luma(path.join(work, "data/games", g.file), t) - luma("game.mp4", t)) < 2, `${t}s`);
    assert.equal((await have()).done, true); assert.equal((await says(await put(0, "x"), 409)).code, "done");
    assert.deepEqual(fs.readdirSync(path.join(work, "data/tmp")).filter((f) => f.includes(id)), []);
  });
  await check("a waiting or failed game takes its video again, without a new game", async () => {
    const { id } = await call("/api/games", "POST", { team_id: team, source: "upload", title: "Second try" }), page = async () => (await fetch(`${base}/games/${id}`)).text();
    const put = async (body) => { assert.equal((await fetch(`${base}/api/games/${id}/file`, { method: "PUT", body })).status, 200); return (await settled(id)).game; };
    assert.match(await page(), /Upload Video Again/);
    const bad = await put("this is not a video"); assert.equal(bad.status, "failed"); assert.ok(bad.error); assert.match(await page(), /Upload Video Again/);
    const good = await put(fs.readFileSync(path.join(work, "silent.mp4"))); assert.equal(good.status, "ready", good.error); assert.equal(good.error, null); assert.doesNotMatch(await page(), /Upload Video Again/);
  });
  await check("teams can be renamed, and deleting one takes only its own files", async () => {
    const { id: t } = await call("/api/teams", "POST", { name: "Old Name", sport: "Basketball", season: "2025" }), { id: p } = await call(`/api/teams/${t}/players`, "POST", { name: "Lee Park", jersey: "4" });
    assert.deepEqual(await call(`/api/teams/${t}`, "PATCH", { name: " New Name " }), { id: t, name: "New Name", season: "2025" }); await call(`/api/teams/${t}`, "PATCH", { name: " " }, 400); await call(`/api/teams/${t}`, "PATCH", { season: "" });
    assert.match(await (await fetch(`${base}/teams/${t}`)).text(), /New Name/); assert.deepEqual(sql("SELECT name, season FROM teams WHERE id=?", t), [{ name: "New Name", season: "" }]);
    const { id: g } = await call("/api/games", "POST", { team_id: t, source: "url", title: "x", url: path.join(work, "silent.mp4") }); await settled(g);
    const { tag } = await call(`/api/games/${g}/tags`, "POST", { type: "finish", t: 4, player_id: p }), { id: r } = await call(`/api/players/${p}/reels`, "POST", { kind: "coach", tags: [tag.id] });
    await call(`/api/teams/${t}`, "DELETE", undefined, 409); await reelDone(p, r);
    await fetch(`${base}/api/players/${p}/photo`, { method: "PUT", body: fs.readFileSync(path.join(work, "face.jpg")) }); await fetch(`${base}/api/players/${p}/song`, { method: "PUT", body: fs.readFileSync(path.join(work, "song.wav")) });
    const files = () => fs.readdirSync(path.join(work, "data"), { recursive: true }).filter((f) => [g, p, r].some((x) => f.includes(x))), rest = () => sql("SELECT (SELECT count(*) FROM teams) t, (SELECT count(*) FROM games) g, (SELECT count(*) FROM players) p")[0], was = rest(); assert.equal(files().length, 6, files().join());
    await call(`/api/teams/${t}`, "DELETE"); assert.deepEqual(files(), []); assert.deepEqual(rest(), { t: was.t - 1, g: was.g - 1, p: was.p - 1 }); await call(`/api/teams/${t}`, "DELETE", undefined, 404);
    for (const x of ["games WHERE team_id", "players WHERE team_id", "reels WHERE player_id", "tags WHERE player_id", "songs WHERE player_id"]) assert.equal(sql(`SELECT count(*) n FROM ${x}=?`, x.includes("team_id") ? t : p)[0].n, 0, x);
  });
  await check("a view-only link opens the film without an account, until it's reset", async () => {
    sql("UPDATE players SET email='kid.private@example.com', phone='8045550199' WHERE id=?", p7); sql("UPDATE tags SET note='needs work on defense' WHERE id=?", tags.big.id);
    const url = `/api/games/${game}/share`, { path: link } = await call(url, "POST"); assert.match(link, /^\/share\/game\/[\w-]{32}$/); assert.equal((await call(url, "POST")).path, link, "asking again gives the same link");
    const open = (u, o) => as("", () => fetch(base + u, { redirect: "manual", ...o })), r = await open(link), html = (await r.text()).replace(/<!-- -->/g, ""); assert.equal(r.status, 200);
    for (const s of ["View only", "vs. Central", "Test Wolves", "Box Score", "Big Play", `${link}/video`, "noindex"]) assert.ok(html.includes(s), s);
    for (const s of ["kid.private", "8045550199", "needs work on defense", "Share with Team", "Export Reels", "Make 16:9", "Tag a play", "Edit play", `/media/game/${game}`, "pat@example.com"]) assert.ok(!html.includes(s), `${s} must not be on a shared page`);
    assert.equal((await open(`${link}/video`, { headers: { Range: "bytes=0-99" } })).status, 206); const still = await open(`${link}/video?poster`); assert.equal(still.headers.get("content-type"), "image/jpeg"); await still.arrayBuffer();
    // The link is for watching. It doesn't open the game itself, or anything that changes it.
    for (const [u, o, want] of [[`/api/games/${game}`, {}, 401], [`/media/game/${game}`, {}, 401], [`/api/games/${game}/tags`, { method: "POST", body: "{}" }, 401], [`${link}/video`, { method: "DELETE" }, 405]]) assert.equal((await open(u, o)).status, want, u);
    const { path: fresh } = await call(url, "POST", { reset: true }); assert.notEqual(fresh, link); for (const u of [link, `${link}/video`, "/share/game/nope"]) assert.equal((await open(u)).status, 404, u); assert.equal((await open(fresh)).status, 200);
    await call(url, "DELETE"); for (const u of [fresh, `${fresh}/video`]) assert.equal((await open(u)).status, 404); sql("UPDATE players SET email='', phone='' WHERE id=?", p7); sql("UPDATE tags SET note='' WHERE id=?", tags.big.id);
  });
  await check("emails go out when a game or reel is ready, and only then", async () => {
    const got = (s) => shop.mail.filter((m) => m.subject === s), [r] = sql("SELECT id FROM reels WHERE player_id=? AND status='ready' ORDER BY rowid DESC", p7);
    const g = (await until(async () => got("Your game is ready to tag"), (x) => x.some((m) => m.text.includes(`/games/${game}`)), "game email")).filter((m) => m.text.includes(`${base}/games/${game}`)); assert.equal(g.length, 1); assert.deepEqual(g[0].to, ["pat@example.com"]);
    const reel = await until(async () => got("Your highlight reel is ready").find((m) => m.text.includes(`${base}/media/reel/${r.id}?download`)), Boolean, "reel email"); assert.match(reel.text, /Watch it:/);
    for (const { id } of sql("SELECT id FROM games WHERE status='failed'")) assert.ok(!shop.mail.some((m) => m.text.includes(id)), "no email for a game that failed");
  });
  await check("a restart picks up the games and reels it interrupted", async () => {
    const dir = path.join(work, "again"), at = (...x) => path.join(dir, ...x), start = () => spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", "3194"], { cwd: root, env: { ...process.env, TAPD_DATA_DIR: dir, BUZZERCLIP_DATA_DIR: "", READ_ONLY_DEMO: "", TAPD_DEMO: "", TAPD_LOCAL_FILES: "1", RESEND_API_KEY: "", STRIPE_SECRET_KEY: "" } });
    for (const d of ["games", "tmp"]) fs.mkdirSync(at(d), { recursive: true }); sql("VACUUM INTO ?", at("tapd.db"));
    const [src] = sql("SELECT file, width gw, height gh, has_audio FROM games WHERE id=?", game); fs.copyFileSync(path.join(work, "data/games", src.file), at("games", src.file));
    const d = new Database(at("tapd.db")), spec = (file) => JSON.stringify({ clips: [{ id: tags.big.id, game_id: game, type: "big", title: "x", t: 60, start: 58, end: 61, ...src, file }], look: { framing: "full", transition: "cut", labels: false, music: null } });
    for (const [id, link, tries] of [["r-file", null, 0], ["r-link", path.join(work, "silent.mp4"), 0], ["r-gone", null, 0], ["r-stuck", null, 3]]) { d.prepare("INSERT INTO games (id,team_id,title,source,status) VALUES (?,?,'x','upload','processing')").run(id, team); d.prepare("INSERT INTO game_jobs (game_id,link,tries) VALUES (?,?,?)").run(id, link, tries); }
    for (const id of ["r-file", "r-stuck"]) fs.copyFileSync(path.join(work, "silent.mp4"), at("tmp", `game-${id}`));
    for (const [id, status, file] of [["r-reel", "rendering", src.file], ["r-next", "queued", src.file], ["r-lost", "rendering", "missing.mp4"]]) { d.prepare("INSERT INTO reels (id,player_id,kind,status,clip_count) VALUES (?,?,'coach',?,1)").run(id, p7, status); d.prepare("INSERT INTO reel_jobs (reel_id,spec) VALUES (?,?)").run(id, spec(file)); }
    fs.mkdirSync(at("tmp/reel-old")); fs.writeFileSync(at("tmp/reel-old/x.mov"), "x"); fs.writeFileSync(at("tmp/game-up.0123456789abcdef.part"), "half");
    const again = start();
    try {
      const rows = () => d.prepare("SELECT id, status, error FROM games WHERE id LIKE 'r-%' UNION ALL SELECT id, status, error FROM reels WHERE id LIKE 'r-%'").all();
      const done = Object.fromEntries((await until(async () => rows(), (x) => x.every((r) => ["ready", "failed"].includes(r.status)), "recovery")).map((r) => [r.id, r]));
      for (const id of ["r-file", "r-link", "r-reel", "r-next"]) assert.equal(done[id].status, "ready", `${id}: ${done[id].error}`);
      assert.match(done["r-gone"].error, /is gone/); assert.match(done["r-lost"].error, /is gone/); assert.match(done["r-stuck"].error, /kept stopping/);
      assert.ok(Math.abs(probe(at("reels/r-reel.mp4")).format.duration - 7.5) < 0.1); await until(async () => d.prepare("SELECT (SELECT count(*) FROM game_jobs)+(SELECT count(*) FROM reel_jobs) n").get().n, (n) => n === 0, "jobs cleared");
      assert.deepEqual(fs.readdirSync(at("tmp")).filter((f) => f !== "game-r-stuck"), ["game-up.0123456789abcdef.part"], "leftovers go, a half-finished upload stays");
    } finally { d.close(); again.kill(); }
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
  await check("finding plays automatically stays off until TAPD_AUTOCLIP says on, even with a key", async () => {
    const { id } = await call("/api/games", "POST", { team_id: team, source: "url", title: "Off", url: path.join(work, "silent.mp4"), clip_mode: "player", target_jersey: "7", target_color: "White" }), { game: g } = await settled(id);
    assert.deepEqual([g.status, g.ai_status, g.ai_message], ["ready", "idle", ""]); assert.match((await call(`/api/games/${id}/detect`, "POST", undefined, 409)).error, /isn't available yet/); assert.equal(aiAsked, null, "nothing was sent");
    assert.doesNotMatch(await (await fetch(`${base}/games/${id}`)).text(), /Find plays automatically|Find Plays/); await call(`/api/games/${id}`, "DELETE");
  });
  await check("a highlight the athlete already has skips clipping and lands on the reel", async () => {
    const { id } = await call("/api/games", "POST", { team_id: team, source: "url", title: "My highlights", url: path.join(work, "silent.mp4"), clip_mode: "highlight", player_id: p7 });
    const { game: g } = await settled(id); assert.equal(g.status, "ready"); assert.equal(g.clip_mode, "highlight"); assert.equal(g.ai_status, "idle");
    const reel = await until(() => call(`/api/players/${p7}/reels`), (r) => r.reels.some((x) => x.kind === "coach" && x.status === "ready"), "highlight reel");
    assert.ok(reel.reels.some((x) => x.kind === "coach" && x.status === "ready"));
    await call(`/api/games/${id}/detect`, "POST", { clip_mode: "highlight", player_id: p7 }, 409);
    const before = (await call(`/api/players/${p7}/reels`)).reels.filter((x) => x.kind === "coach" && x.status === "ready");
    const again = await call("/api/games", "POST", { team_id: team, source: "url", title: "Newer highlights", url: path.join(work, "silent.mp4"), clip_mode: "highlight", player_id: p7 });
    await settled(again.id);
    const after = await until(() => call(`/api/players/${p7}/reels`), (r) => r.reels.filter((x) => x.kind === "coach" && x.status === "ready").length > before.length, "newer highlight reel");
    const coaches = after.reels.filter((x) => x.kind === "coach" && x.status === "ready");
    assert.equal(coaches.length, before.length + 1);
    assert.ok(before.every((x) => coaches.some((y) => y.id === x.id)), "the earlier coach reel stays");
    const slug = sql("SELECT slug FROM players WHERE id=?", p7)[0].slug;
    const page = await (await fetch(`${base}/p/${slug}?preview=1`)).text();
    assert.ok(page.includes(`/media/reel/${coaches[0].id}`), "the recruiting page leads with the newest highlight");
  });
  await check("college matching offers 20 to 50 programs and waits for approval before test-mode send", async () => {
    sql("UPDATE players SET height=?, position=?, gpa=?, state=?, email=?, adult=1 WHERE id=?", "6'2\"", "PG", 3.8, "VA", "athlete@example.com", p7);
    const list = await call(`/api/matches/${p7}`); assert.ok(list.list.length >= 20 && list.list.length <= 50, String(list.list.length));
    await call("/api/outreach/send", "POST", { player_id: p7 }, 409);
    await call(`/api/matches/${p7}`, "POST", { ids: list.list.map((x) => x.id), approve: true, adult: true });
    sql("UPDATE programs SET recruiting_coach_name='Casey Reed', recruiting_coach_email='casey@school.edu' WHERE id=?", list.list[0].id);
    // The first go only drafts. Nothing leaves until each email is approved, and changing its words takes the approval away.
    const first = await call("/api/outreach/send", "POST", { player_id: p7 }); assert.equal(first.sent, 0); assert.ok(first.waiting >= 1); assert.equal(sql("SELECT count(*) n FROM outreach_log WHERE player_id=?", p7)[0].n, 0);
    const [{ id: note }] = sql("SELECT id FROM outreach WHERE player_id=? AND program_id=?", p7, list.list[0].id), patch = (b, want) => call(`/api/outreach/${note}`, "PATCH", b, want);
    await patch({ approve: true }); await patch({ subject: "New words" }); assert.equal((await call("/api/outreach/send", "POST", { player_id: p7 })).sent, 0, "new words need a new yes");
    // Under 18, a parent or guardian has to approve, and can take it back.
    const ok = { ids: list.list.map((x) => x.id), approve: true, adult: false };
    await call(`/api/matches/${p7}`, "POST", { revoke: true }); await call("/api/outreach/send", "POST", { player_id: p7 }, 409); await patch({ approve: true }, 409); await patch({ status: "Sent" }, 409);
    await call(`/api/matches/${p7}`, "POST", ok, 400); await call(`/api/matches/${p7}`, "POST", { ...ok, parent_ok: true, parent_email: "nope" }, 400);
    await call(`/api/matches/${p7}`, "POST", { ...ok, parent_ok: true, parent_email: "mom@example.com" }); assert.ok(sql("SELECT parent_ok_at FROM players WHERE id=?", p7)[0].parent_ok_at);
    await patch({ approve: true });
    // A page that was taken down can't be sent to anyone, and its link, photo and reels close.
    const slug = sql("SELECT slug FROM players WHERE id=?", p7)[0].slug, reel = (await call(`/api/players/${p7}/reels`)).reels.find((r) => r.status === "ready").id, seen = () => Promise.all([`/p/${slug}`, `/media/reel/${reel}`].map((u) => web(base + u).then((r) => r.status)));
    assert.deepEqual(await seen(), [200, 200]); await call(`/api/players/${p7}/page`, "POST", { on: false }); assert.deepEqual(await seen(), [404, 401]); await call("/api/outreach/send", "POST", { player_id: p7 }, 409);
    await call(`/api/players/${p7}/page`, "POST", { on: true }); assert.deepEqual(await seen(), [200, 200]); assert.equal((await web(`${base}/api/players/${p7}/page`, { method: "POST", body: '{"on":false}' })).status, 401);
    const sent = await call("/api/outreach/send", "POST", { player_id: p7 }); assert.equal(sent.test, true); assert.ok(sent.sent >= 1);
    const log = sql("SELECT test, reply_to FROM outreach_log WHERE player_id=?", p7); assert.ok(log.length); assert.ok(log.every((r) => r.test === 1 && r.reply_to === "athlete@example.com"));
  });
  await check("a follow-up goes out once when it is due, and stays in test mode", async () => {
    sql("UPDATE outreach SET follow_at=datetime('now','-1 day') WHERE player_id=? AND status IN ('Sent','Viewed')", p7);
    const due = sql("SELECT id FROM outreach WHERE player_id=? AND follow_at IS NOT NULL", p7);
    assert.ok(due.length);
    await until(() => sql("SELECT id FROM outreach_log WHERE player_id=? AND kind='follow-7'", p7), (rows) => rows.length >= 1, "7-day follow-up");
    await new Promise((r) => setTimeout(r, 3500));
    const follows = sql("SELECT kind, test FROM outreach_log WHERE player_id=? AND kind LIKE 'follow%'", p7);
    assert.equal(follows.filter((r) => r.kind === "follow-7").length, due.length);
    assert.ok(follows.every((r) => r.test === 1));
  });
  await check("roster photo is read, and junk is refused", async () => {
    ff("-f", "lavfi", "-i", "color=white:s=3000x1500", "-frames:v", "1", "page.png");
    const send = async (body, want) => { const r = await fetch(`${base}/api/roster-photo`, { method: "POST", body }), j = await r.json(); assert.equal(r.status, want, JSON.stringify(j)); return j; };
    await send("not a photo", 400);
    assert.deepEqual((await send(fs.readFileSync(path.join(work, "page.png")), 200)).players[0].name, "Hill, Jalen");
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
  await check("promo code: price, bad codes refused, a new profile is not a use", async () => {
    await call("/api/codes", "POST", { code: "hill3", owner: "Jalen" }); await call("/api/codes", "POST", { code: "HILL3", owner: "Copy" }, 400); await call("/api/codes", "POST", { code: "a b", owner: "x" }, 400);
    assert.equal((await call("/api/promo", "POST", { code: " Hill3 " })).price, 7); await call("/api/promo", "POST", { code: "NOPE" }, 404);
    const kid = { name: "Ana Ruiz", jersey: "4", position: "PG", height: `5'8"`, gpa: "3.9", grad_year: "2027", city: "Austin", state: "TX", squad: "women" };
    await call("/api/athletes", "POST", { ...kid, code: "NOPE" }, 400); await call("/api/athletes", "POST", { ...kid, state: "ZZ" }, 400);
    ana = (await call("/api/athletes", "POST", { ...kid, code: "HILL3" })).id;
    // Name and number are enough to start. The rest is added later, and only a team of one can be renamed from the player page.
    const { id: quick } = await call("/api/athletes", "POST", { name: "Bo Tran", jersey: "9" }); await call(`/api/players/${quick}`, "PATCH", { height: `6'0"`, state: "TX", team: "Eastside" });
    const mine = await (await fetch(`${base}/athlete/${quick}`)).text(); assert.match(mine, /Eastside/); assert.match(mine, /Bo Tran/);
    await call(`/api/players/${p7}`, "PATCH", { team: "Hijacked" }); assert.doesNotMatch(await (await fetch(`${base}/teams/${team}`)).text(), /Hijacked/);
    const html = (await (await fetch(`${base}/ambassadors`)).text()).replace(/<!-- -->/g, ""); assert.match(html, /HILL3<\/td>.*?text-2xl">0<\/td>/s);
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
  await check("nobody else can open or change an account's things", async () => {
    sql("INSERT OR IGNORE INTO teams (id,name,sport) VALUES ('demo-team','Sample','Basketball')"); sql("INSERT INTO players (id,team_id,name,jersey,slug) VALUES ('demo-p','demo-team','Sample Kid','98','sample-kid')");
    sql("INSERT INTO games (id,team_id,title,source,status,duration) VALUES ('demo-g','demo-team','Sample game','upload','ready',50)"); sql("INSERT INTO tags (id,game_id,player_id,type,t,start,end) VALUES ('demo-t','demo-g','demo-p','finish',10,4,12)"); sql("INSERT INTO reels (id,player_id,kind,status) VALUES ('demo-r','demo-p','coach','ready')");
    sql("INSERT INTO outreach (id,player_id,program_id) VALUES ('demo-o','demo-p','wabash')");
    for (const [id, g] of [["my-c", game], ["demo-c", "demo-g"]]) sql("INSERT INTO ai_candidates (id,game_id,t,type,confidence) VALUES (?,?,5,'finish',1)", id, g);
    sql("INSERT INTO opponents (id,userId,name) SELECT 'my-opp', id, 'East' FROM users WHERE email='pat@example.com'"); sql("INSERT INTO scout_clips (id,opponent_id,game_id,t,start,end,labels) VALUES ('my-sc','my-opp',?,10,4,12,'[]')", game);
    sql("INSERT INTO albums (id,opponent_id,name) VALUES ('my-al','my-opp','Press')"); sql("INSERT INTO album_exports (id,opponent_id,title,status) VALUES ('my-ex','my-opp','x','ready')");
    const stranger = await join("stranger@example.com", "coach");
    const [reel] = sql("SELECT id FROM reels WHERE player_id=? AND status='ready'", p7), [mail] = sql("SELECT id FROM outreach WHERE player_id=?", p7);
    const mine = { games: game, players: p7, tags: tags.big.id, reels: reel.id, outreach: mail.id, teams: team, candidates: "my-c", opponents: "my-opp", scout: "my-sc", albums: "my-al", exports: "my-ex" }, sample = { candidates: "demo-c", games: "demo-g", players: "demo-p", tags: "demo-t", reels: "demo-r", outreach: "demo-o", teams: "demo-team" };
    const count = () => JSON.stringify(["teams", "players", "games", "tags", "reels", "outreach", "promo_codes", "ai_candidates", "opponents", "scout_clips", "albums", "album_exports"].map((t) => sql(`SELECT * FROM ${t} ORDER BY 1`))), before = count();
    let tried = 0;
    // Finds every route about one thing in the code, so one added later is covered too.
    for (const f of fs.readdirSync(path.join(root, "src/app/api"), { recursive: true }).map((x) => x.replaceAll("\\", "/")).filter((x) => x.includes("[id]") && x.endsWith("route.ts")))
      for (const [, method] of fs.readFileSync(path.join(root, "src/app/api", f), "utf8").matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)/g))
        for (const [who, ids, want] of [[stranger, mine, 404], ["", mine, 401], [stranger, sample, method === "GET" ? 200 : 403], ["", sample, method === "GET" ? 200 : 401]]) {
          // The sample team has no scouting of its own.
          if (!ids[f.split("/")[0]]) continue;
          // How far an upload got is only for the owner, sample team or not.
          const inside = ids === sample && f.endsWith("file/route.ts") && method === "GET" ? (who ? 403 : 401) : want;
          const url = "/api/" + f.replace("/route.ts", "").replace(/(\w+)\/\[id\]/, (_, k) => `${k}/${ids[k]}`), r = await as(who, () => fetch(base + url, { method, ...(method !== "GET" && { body: "{}" }) }));
          assert.equal(r.status, inside, `${method} ${url} as ${who ? "a stranger" : "nobody"}`); tried++;
        }
    assert.ok(tried >= 60, `only ${tried} tries`);
    await as(stranger, async () => {
      await call("/api/games", "POST", { team_id: team, source: "upload" }, 404); await call("/api/outreach", "POST", { player_id: p7, program_id: "wabash" }, 404); await call("/api/codes", "POST", { code: "STEAL1", player_id: p7 }, 404);
      for (const u of ["/dashboard?role=coach", "/athlete", "/ambassadors"]) assert.doesNotMatch(await (await fetch(base + u)).text(), /Test Wolves|O&#x27;Neil|HILL3<\/td>/, u);
    });
    await as("", async () => { for (const [u, b] of [["/api/teams", { name: "x" }], ["/api/athletes", { name: "x", jersey: "1" }], ["/api/codes", { code: "ABC", owner: "x" }], ["/api/roster-photo", {}], ["/api/billing/checkout", { plan: "athlete" }], ["/api/billing/portal", {}]]) await call(u, "POST", b, 401); });
    assert.equal(count(), before);
    const pages = (x) => [`/teams/${x.teams}`, `/games/${x.games}`, `/studio/${x.players}`, `/athlete/${x.players}`, `/outreach/${x.players}`];
    for (const u of [...pages(mine), `/live/${game}`, `/games/${game}/review`, "/scouting/my-opp"]) { assert.equal((await as(stranger, () => fetch(base + u))).status, 404, u); const r = await as("", () => fetch(base + u, { redirect: "manual" })); assert.equal(r.status, 307, u); assert.equal(r.headers.get("location"), `/login?next=${encodeURIComponent(u)}`); }
    for (const who of [stranger, ""]) for (const u of pages(sample)) { const r = await as(who, () => fetch(base + u)); assert.equal(r.status, 200, u); assert.match(await r.text(), /This is the sample team/, u); }
    for (const [who, want] of [[stranger, 404], ["", 401], [me, 200]]) { const r = await as(who, () => fetch(`${base}/media/game/${game}`)); assert.equal(r.status, want); await r.arrayBuffer(); }
    assert.equal((await as("", () => fetch(base + "/athlete?new", { redirect: "manual" }))).headers.get("location"), "/signup?role=player&next=%2Fathlete%3Fnew");
  });
  await check("paying: gates, passes, codes, plans, cancelling", async () => {
    const kid = await join("kid@example.com"), user = () => sql("SELECT * FROM users WHERE email='kid@example.com'")[0], uid = user().id;
    sql("UPDATE programs SET head_coach_name='Jo Fox', head_coach_email='jfox@secret.edu' WHERE id='wabash'");
    await as(kid, async () => {
      const { id: p } = await call("/api/athletes", "POST", { name: "Kid One", jersey: "5", position: "PG", height: `6'1"`, state: "IN", gpa: "3.5" }), { team: t } = await call(`/api/players/${p}`), [{ slug }] = sql("SELECT slug FROM players WHERE id=?", p);
      const add = async () => { const { id } = await call("/api/games", "POST", { team_id: t, source: "url", title: "Game", url: path.join(work, "silent.mp4") }); assert.equal((await settled(id)).game.status, "ready"); return { id, tag: (await call(`/api/games/${id}/tags`, "POST", { type: "finish", t: 4, player_id: p })).tag.id }; };
      const g1 = await add(), cut = (tags, want = 200) => call(`/api/players/${p}/reels`, "POST", { kind: "coach", tags }, want), page = (who) => as(who, () => fetch(`${base}/p/${slug}`));
      // One game on a free account. Uploads that never arrived don't use it up.
      sql("INSERT INTO games (id,team_id,title,source,status) VALUES ('kid-lost',?,'Lost','upload','waiting')", t);
      const more = await call("/api/games", "POST", { team_id: t, source: "upload", title: "Two" }, 402); assert.equal(more.code, "upgrade"); assert.match(more.error, /1 game upload/);
      assert.equal((await fetch(`${base}/api/games/kid-lost/file`, { method: "PUT", body: "x" })).status, 402); sql("DELETE FROM games WHERE id='kid-lost'");
      // Free: upload and tag, but not export, publish or see emails.
      assert.equal((await cut([g1.tag], 402)).code, "upgrade"); assert.equal(sql("SELECT count(*) n FROM reels WHERE player_id=?", p)[0].n, 0); assert.equal((await page("")).status, 404); assert.match(await (await page(kid)).text(), /Only you can see this page/);
      assert.equal((await call("/api/outreach", "POST", { player_id: p, program_id: "wabash" }, 402)).code, "upgrade");
      const list = async () => (await (await fetch(`${base}/outreach/${p}`)).text()).replaceAll('\\"', '"'); assert.doesNotMatch(await list(), /secret\.edu/); assert.match(await list(), /"locked":true/); assert.match(await as("", async () => (await fetch(`${base}/outreach/demo-p`)).text()), /Unlock/); assert.doesNotMatch(await as("", async () => (await fetch(`${base}/outreach/demo-p`)).text()), /secret\.edu/);
      const buy = (b, want = 200) => call("/api/billing/checkout", "POST", b, want), last = () => shop.asked.at(-1), amount = () => last()["line_items[0][price_data][unit_amount]"], done = (n) => { Object.assign(shop.sessions[n], { status: "complete", payment_status: "paid" }); return shop.sessions[n]; };
      await buy({ plan: "free" }, 400); await buy({ plan: "athlete", interval: "week" }, 400); await buy({ plan: "first_game", promoCode: "NOPE" }, 400);
      await call("/api/codes", "POST", { code: "MINE1", owner: "Kid" }); await buy({ plan: "first_game", promoCode: "MINE1" }, 400); assert.equal(shop.asked.length, 0);
      assert.match((await buy({ plan: "first_game" })).url, /checkout\.stripe\.test\/cs_test_1$/); assert.equal(amount(), "900"); assert.equal(last().mode, "payment");
      await buy({ plan: "first_game", promoCode: "hill3", next: "//evil.com" }); assert.equal(amount(), "700"); assert.equal(last()["metadata[promoCode]"], "HILL3"); assert.equal(last().client_reference_id, uid); assert.match(last().success_url, /\/billing\?session_id=\{CHECKOUT_SESSION_ID\}&next=%2Fdashboard$/);
      // Only a paid, signed event counts, and only once.
      const paid = (n, o) => hook({ type: "checkout.session.completed", data: { object: shop.sessions[n] } }, o);
      assert.equal((await paid("cs_test_2")).status, 200); assert.equal(user().plan, "free", "opened but not paid"); done("cs_test_2");
      assert.equal((await paid("cs_test_2", { secret: "whsec_wrong" })).status, 400); assert.equal((await post("/api/billing/webhook", { type: "checkout.session.completed", data: { object: shop.sessions.cs_test_2 } })).status, 400); assert.equal(user().plan, "free");
      for (let i = 0; i < 3; i++) assert.equal((await paid("cs_test_2")).status, 200);
      assert.deepEqual([user().plan, user().gameCredits, user().stripeCustomerId], ["first_game", 1, "cus_cs_test_2"]); assert.deepEqual(sql("SELECT code, userId, plan, amount FROM ambassador_referrals WHERE userId=?", uid), [{ code: "HILL3", userId: uid, plan: "first_game", amount: 700 }]);
      assert.match((await as(coach, async () => (await fetch(`${base}/ambassadors`)).text())).replace(/<!-- -->/g, ""), /HILL3<\/td>.*?text-2xl">1<\/td>/s);
      // One game's worth, spent on the first export.
      const g2 = await add();
      assert.equal((await page("")).status, 200); await cut([g1.tag, g2.tag], 402); assert.equal(user().gameCredits, 1); assert.equal((await call(`/api/players/${p}/clips`)).passes, 1);
      const { id: r1 } = await cut([g1.tag]); assert.equal(user().gameCredits, 0); assert.equal((await reelDone(p, r1)).status, "ready"); await cut([g1.tag]); assert.equal((await cut([g2.tag], 402)).code, "upgrade"); await call("/api/outreach", "POST", { player_id: p, program_id: "wabash" }, 402);
      // A subscription, confirmed by coming back from Stripe before any webhook. Somebody else's receipt is worth nothing.
      await buy({ plan: "athlete", interval: "month" }); assert.equal(amount(), "1900"); await buy({ plan: "athlete" }); assert.equal(amount(), "11900"); assert.equal(last()["line_items[0][price_data][recurring][interval]"], "year"); assert.equal(last().customer, "cus_cs_test_2");
      const end = Math.floor(Date.now() / 1000) + 30 * 86400, sub = shop.subs.sub_1 = { id: "sub_1", object: "subscription", status: "active", customer: "cus_cs_test_2", metadata: { userId: uid, plan: "athlete" }, items: { data: [{ current_period_end: end, price: { id: "price_x", unit_amount: 11900, recurring: { interval: "year" } } }] } };
      done("cs_test_4").subscription = "sub_1"; await as(coach, async () => { assert.doesNotMatch(await (await fetch(`${base}/billing?session_id=cs_test_4`)).text(), /Payment received/); }); assert.equal(user().plan, "first_game");
      assert.match(await (await fetch(`${base}/billing?session_id=cs_test_4`)).text(), /Payment received/); assert.equal(user().plan, "athlete"); assert.equal(user().planExpiresAt, new Date(end * 1000).toISOString());
      await cut([g2.tag]); assert.match(await list(), /jfox@secret\.edu/); await call("/api/outreach", "POST", { player_id: p, program_id: "wabash" }); assert.equal((await buy({ plan: "athlete" }, 409)).code, "subscribed");
      assert.equal((await call("/api/billing/portal", "POST")).url, "https://billing.stripe.test/cus_cs_test_2");
      // Switching plans in the portal changes only the price. News about some other subscription changes nothing.
      const news = (type, id) => hook({ type: `customer.subscription.${type}`, data: { object: { id } } });
      sub.items.data[0].price = { id: "price_y", unit_amount: 6900, recurring: { interval: "month" } }; assert.equal((await news("updated", "sub_1")).status, 200); assert.equal(user().plan, "program");
      shop.subs.sub_0 = { ...sub, id: "sub_0", status: "canceled" }; await news("deleted", "sub_0"); assert.equal(user().plan, "program"); assert.equal((await news("updated", "sub_gone")).status, 500, "Stripe should try again");
      sub.status = "canceled"; await news("deleted", "sub_1"); assert.deepEqual([user().plan, user().stripeSubscriptionId], ["first_game", null]);
      const g3 = await add(); await cut([g3.tag], 402); await cut([g1.tag]); assert.equal((await page("")).status, 200, "links already sent to coaches keep working");
      // A plan whose date passed long ago stops, even if no webhook ever said so.
      sql("UPDATE users SET plan='athlete', planExpiresAt='2020-01-01T00:00:00Z' WHERE id=?", uid); await cut([g3.tag], 402);
    });
  });
  await check("codes follow people who signed up with one, and only discount a First-Game Pass", async () => {
    const fan = await join("fan@example.com", "player", { code: "HILL3" }), [{ id }] = sql("SELECT id FROM users WHERE email='fan@example.com'"); assert.equal(sql("SELECT referredByCode c FROM users WHERE id=?", id)[0].c, "HILL3");
    const board = async () => (await as(coach, async () => (await fetch(`${base}/ambassadors`)).text())).match(/HILL3<\/td>.*?text-2xl">(\d+)<\/td>.*?text-2xl">(\d+)<\/td>/s).slice(1).map(Number), [uses, years] = await board();
    await as(fan, async () => {
      const buy = async (b) => { const n = new URL((await call("/api/billing/checkout", "POST", b)).url).pathname.slice(1); return [n, shop.asked.at(-1)]; }, cents = (o) => o["line_items[0][price_data][unit_amount]"];
      const [, pass] = await buy({ plan: "first_game" }); assert.equal(cents(pass), "700"); assert.equal(pass["metadata[promoCode]"], "HILL3");
      const [, team] = await buy({ plan: "team", interval: "month" }); assert.equal(cents(team), "3900"); assert.equal(team["metadata[promoCode]"], "HILL3");
      const [n, year] = await buy({ plan: "athlete", interval: "year" }); assert.equal(cents(year), "11900"); assert.equal(year["metadata[promoCode]"], "HILL3");
      const end = Math.floor(Date.now() / 1000) + 365 * 86400; shop.subs.sub_fan = { id: "sub_fan", object: "subscription", status: "active", customer: `cus_${n}`, metadata: { userId: id, plan: "athlete" }, items: { data: [{ current_period_end: end, price: { id: "price_x", unit_amount: 11900, recurring: { interval: "year" } } }] } };
      Object.assign(shop.sessions[n], { status: "complete", payment_status: "paid", subscription: "sub_fan" }); assert.equal((await hook({ type: "checkout.session.completed", data: { object: shop.sessions[n] } })).status, 200);
      assert.deepEqual(await board(), [uses + 1, years + 1]);
      // A refund ends the subscription, and the ambassador isn't paid for it.
      const page = async () => (await fetch(`${base}/billing`)).text(), row = () => sql("SELECT plan, stripeSubscriptionId s FROM users WHERE id=?", id)[0];
      assert.match(await page(), /Request First-Reel Refund/); assert.equal(row().plan, "athlete");
      sql("UPDATE payments SET createdAt=datetime('now','-8 days') WHERE userId=?", id); assert.doesNotMatch(await page(), /Request First-Reel Refund/); await call("/api/billing/refund", "POST", undefined, 409); sql("UPDATE payments SET createdAt=datetime('now','-6 days') WHERE userId=?", id);
      const had = shop.refunds.length, both = await Promise.all([1, 2].map(() => fetch(`${base}/api/billing/refund`, { method: "POST" }).then((r) => r.status))); assert.deepEqual(both.sort(), [200, 409]);
      assert.equal(shop.refunds.length, had + 1); assert.equal(shop.refunds.at(-1).payment_intent, `pi_in_${n}`); assert.equal(shop.subs.sub_fan.status, "canceled"); assert.deepEqual(row(), { plan: "free", s: null }); assert.deepEqual(await board(), [uses, years]);
      assert.doesNotMatch(await page(), /Request First-Reel Refund/); await hook({ type: "checkout.session.completed", data: { object: shop.sessions[n] } }); assert.equal(row().plan, "free", "an old receipt doesn't bring the plan back");
      assert.doesNotMatch(await (await fetch(`${base}/billing?session_id=${n}`)).text(), /Payment received/);
    });
    // Nobody can earn from their own code.
    await as(await join("self@example.com"), async () => { await call("/api/codes", "POST", { code: "SELFY", owner: "Me" }); sql("UPDATE users SET referredByCode='SELFY' WHERE email='self@example.com'"); await call("/api/billing/checkout", "POST", { plan: "first_game" }); assert.equal(shop.asked.at(-1)["metadata[promoCode]"], undefined); assert.equal(shop.asked.at(-1)["line_items[0][price_data][unit_amount]"], "900"); });
  });
  await check("refunding a First-Game Pass takes back what it opened, once", async () => {
    await as("", () => call("/api/billing/refund", "POST", undefined, 401));
    const mel = await join("mel@example.com"), row = () => sql("SELECT id, plan, gameCredits FROM users WHERE email='mel@example.com'")[0];
    await as(mel, async () => {
      await call("/api/billing/refund", "POST", undefined, 409); const { id: p } = await call("/api/athletes", "POST", { name: "Mel One", jersey: "5" }), { team: t } = await call(`/api/players/${p}`), [{ slug }] = sql("SELECT slug FROM players WHERE id=?", p), open = async () => (await as("", () => fetch(`${base}/p/${slug}`))).status;
      const buy = async () => { const n = new URL((await call("/api/billing/checkout", "POST", { plan: "first_game" })).url).pathname.slice(1); Object.assign(shop.sessions[n], { status: "complete", payment_status: "paid" }); await hook({ type: "checkout.session.completed", data: { object: shop.sessions[n] } }); return n; }, n = await buy();
      assert.equal(row().gameCredits, 1); assert.equal(await open(), 200); sql("INSERT INTO games (id,team_id,title,source,status,duration,unlocked) VALUES ('mel-g',?,'Game','upload','ready',50,1)", t); sql("UPDATE users SET gameCredits=0 WHERE id=?", row().id);
      // Stripe saying no leaves everything as it was, so it can be tried again.
      shop.broken = true; await call("/api/billing/refund", "POST", undefined, 502); shop.broken = false; assert.equal(row().plan, "first_game"); assert.equal(sql("SELECT refundedAt r FROM payments WHERE id=?", n)[0].r, null);
      await call("/api/billing/refund", "POST"); assert.equal(shop.refunds.at(-1).payment_intent, `pi_${n}`); assert.match(shop.refunds.at(-1).again, new RegExp(n)); assert.equal(row().plan, "free"); assert.equal(sql("SELECT unlocked u FROM games WHERE id='mel-g'")[0].u, 0); assert.equal(await open(), 404);
      // The guarantee is for the first purchase only.
      await buy(); assert.deepEqual([row().plan, row().gameCredits], ["first_game", 1]); await call("/api/billing/refund", "POST", undefined, 409); assert.doesNotMatch(await (await fetch(`${base}/billing`)).text(), /Request First-Reel Refund/);
    });
  });
  await check("forgotten passwords: one link, one hour, every old sign-in ended", async () => {
    const box = () => shop.mail.filter((m) => m.to[0] === "gus@example.com"), gus = await join("gus@example.com"), ask = (email) => post("/api/auth/forgot", { email }), enter = async (c) => (await web(`${base}/dashboard`, { redirect: "manual", headers: { cookie: c } })).status;
    assert.equal((await ask("nope")).status, 400); const [yes, no] = [await ask(" GUS@example.com"), await ask("nobody-here@example.com")]; assert.deepEqual([yes.status, await yes.text()], [no.status, await no.text()]);
    await until(async () => box().length, (n) => n > 0, "email"); await new Promise((r) => setTimeout(r, 300)); assert.equal(box().length, 1); const [m] = box(); assert.deepEqual([m.to, m.from, m.key], [["gus@example.com"], "Tapd <hi@example.com>", "Bearer re_test"]);
    const link = m.text.match(/http\S+/)[0], token = new URL(link).searchParams.get("token"); assert.ok(link.startsWith(`${base}/reset-password?token=`)); assert.ok(!JSON.stringify(sql("SELECT * FROM password_resets")).includes(token), "only a hash is kept");
    const says = async (u) => (await web(u)).text(); assert.match(await says(link), /Choose a new password/); assert.match(await says(`${base}/reset-password?token=zzz`), /This link has expired/); assert.match(await says(`${base}/login`), /Forgot password\?/); assert.match(await says(`${base}/forgot-password`), /Send Link/);
    for (let i = 0; i < 4; i++) await ask("gus@example.com"); await until(async () => box().length, (n) => n >= 3, "more email"); await new Promise((r) => setTimeout(r, 300)); assert.equal(box().length, 3, "an inbox can't be flooded");
    const set = (token, password) => post("/api/auth/reset", { token, password }), other = new URL(box()[1].text.match(/http\S+/)[0]).searchParams.get("token");
    assert.equal((await set(token, "short")).status, 400); assert.equal((await set("zzz", "battery staple")).status, 410); const r = await set(token, "battery staple"); assert.equal(r.status, 200); assert.equal(await enter(cookieOf(r)), 200); assert.equal(await enter(gus), 307, "old sign-ins end");
    for (const x of [token, other]) assert.equal((await set(x, "another one here")).status, 410); assert.equal((await post("/api/auth/login", { email: "gus@example.com", password: "correct horse" })).status, 401); assert.equal((await post("/api/auth/login", { email: "gus@example.com", password: "battery staple" })).status, 200);
    sql("UPDATE password_resets SET usedAt=NULL, expiresAt=datetime('now','-1 minute')"); assert.equal((await set(token, "another one here")).status, 410, "too late");
  });
  await check("without a webhook secret, made-up events are refused", async () => {
    const at = "http://localhost:3195", other = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", "3195"], { cwd: root, env: { ...process.env, TAPD_DATA_DIR: path.join(work, "nohook"), READ_ONLY_DEMO: "", TAPD_DEMO: "", STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "", MAX_UPLOAD_MB: "1", RESEND_API_KEY: "", STRIPE_API_BASE: `http://127.0.0.1:${PAY}` } });
    try {
      await until(() => web(at).then((r) => r.ok, () => false), Boolean, "second server");
      const send = (id) => web(`${at}/api/billing/webhook`, { method: "POST", body: JSON.stringify({ id, type: "checkout.session.completed", data: { object: {} } }) });
      assert.equal((await send("evt_fake")).status, 400); shop.events.evt_real = { id: "evt_real", object: "event", type: "ping", data: { object: {} } }; assert.equal((await send("evt_real")).status, 200);
      const c = cookieOf(await web(`${at}/api/auth/signup`, { method: "POST", body: JSON.stringify({ name: "A", email: "a@example.com", password: "correct horse", role: "coach" }) })), { id: t } = await (await web(`${at}/api/teams`, { method: "POST", headers: { cookie: c }, body: '{"name":"T"}' })).json();
      // Film over the limit is refused by its size, or cut off if the size wasn't given, and nothing is left on the disk.
      const make = (more) => web(`${at}/api/games`, { method: "POST", headers: { cookie: c }, body: JSON.stringify({ team_id: t, source: "upload", ...more }) }).then((r) => r.json());
      // Asked again if it lands on the connection the server just closed.
      const film = (id) => { const ask = async () => (await (await web(`${at}/api/games/${id}`, { headers: { cookie: c } })).json()).game; return ask().catch(ask); };
      const put = async (id, body) => { const s = await web(`${at}/api/games/${id}/file`, { method: "PUT", headers: { cookie: c }, body, duplex: "half" }).then((r) => r.status, () => 0); return [s, await film(id)]; };
      const chunks = () => new ReadableStream({ start(s) { for (let i = 0; i < 24; i++) s.enqueue(new Uint8Array(65536)); s.close(); } });
      assert.match((await make({ size: 2 ** 21 })).error, /over the 1 MB limit/);
      // The server may hang up while film is still being sent, so an answer isn't guaranteed. What it did with the film is.
      const [s1, g1] = await put((await make()).id, Buffer.alloc(2 ** 20 + 1)); assert.ok([413, 0].includes(s1), `${s1}`); assert.equal(g1.status, "waiting");
      const { id: cut } = await make(), [s2] = await put(cut, chunks()); assert.ok([413, 0].includes(s2), `${s2}`);
      const g2 = await until(() => film(cut), (g) => g.status !== "waiting", "refusal"); assert.equal(g2.status, "failed"); assert.match(g2.error, /over the 1 MB limit/);
      assert.deepEqual(fs.readdirSync(path.join(work, "nohook/tmp")), []);
      // Password emails aren't set up here, so the page points to the contact form.
      const lost = await (await web(`${at}/forgot-password`)).text(); assert.match(lost, /href="\/contact\?about=password"/); assert.doesNotMatch(lost, /whoever set up|mailto:/); assert.equal((await web(`${at}/api/auth/forgot`, { method: "POST", body: '{"email":"a@example.com"}' })).status, 503);
      // Without TAPD_LOCAL_FILES, a pasted link can't reach files here or this computer's own network.
      for (const url of [path.join(work, "silent.mp4"), `http://127.0.0.1:${PAY}/x.mp4`, "http://localhost:3195/x.mp4", "http://[::1]/x.mp4"]) {
        const { id } = await (await web(`${at}/api/games`, { method: "POST", headers: { cookie: c }, body: JSON.stringify({ team_id: t, source: "url", url }) })).json();
        const g = await until(async () => (await (await web(`${at}/api/games/${id}`, { headers: { cookie: c } })).json()).game, (x) => x.status === "failed" || x.status === "ready", "import"); assert.match(g.error ?? "", /Paste a web link|can't be reached/, url);
      }
    } finally { other.kill(); }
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
    assert.equal(n("outreach WHERE body NOT LIKE 'Film: https://demo.example.com/p/%'"), 0); assert.equal(n("tags"), 14); assert.equal(n("reels WHERE status<>'ready'"), 0);
    assert.equal(d.prepare("SELECT count(DISTINCT division) n FROM programs").get().n, 5); d.close();
  });
  await check("public demo: pages and video open, every write is refused", async () => {
    const dir = path.join(work, "demo"), at = "http://localhost:3197", own = { ...process.env, TAPD_DEMO: "1", PORT: "3197", TAPD_BASE_URL: "", RENDER_EXTERNAL_URL: "", RAILWAY_PUBLIC_DOMAIN: "tapd-test.example.com" };
    // It must not start on a folder holding real teams.
    await assert.rejects(promisify(execFile)(process.execPath, ["scripts/demo-server.mjs"], { cwd: root, env: { ...own, TAPD_DATA_DIR: path.join(work, "real") } }), /aren't the demo/);
    const demo = spawn(process.execPath, ["scripts/demo-server.mjs"], { cwd: root, env: { ...own, TAPD_DATA_DIR: dir } });
    let out = ""; demo.stdout.on("data", (x) => (out += x)); demo.stderr.on("data", (x) => (out += x));
    try {
      await until(async () => out, (o) => o.includes("View-only demo on"), "demo server");
      const read = () => { const d = new Database(path.join(dir, "tapd.db"), { readonly: true }); const r = JSON.stringify(["teams", "players", "games", "tags", "reels", "views", "outreach", "promo_codes", "ambassador_referrals", "users", "sessions"].map((t) => d.prepare(`SELECT * FROM ${t} ORDER BY 1`).all())); d.close(); return r; };
      const before = read(), files = () => fs.readdirSync(dir, { recursive: true }).filter((f) => !/-(wal|shm)$/.test(f)).sort().join();
      const [, players, games, tags, reels, , outreach] = JSON.parse(before), had = files(), p = players.find((x) => x.jersey === "3");
      for (const u of ["/", "/dashboard", "/athlete", "/ambassadors", "/teams/demo-team", `/games/${games[0].id}`, `/studio/${p.id}`, `/athlete/${p.id}`, `/outreach/${p.id}`, `/p/${p.slug}`]) assert.equal((await fetch(at + u)).status, 200, u);
      assert.match(await (await fetch(`${at}/dashboard`)).text(), /View-only demo/);
      const pub = await (await fetch(`${at}/p/${p.slug}`)).text(); assert.doesNotMatch(pub, /View-only demo/); assert.match(pub, /Sample player/); assert.doesNotMatch(pub, /Your recruiting page is live/); assert.match(await (await fetch(`${at}/p/${p.slug}?owner=1`)).text(), /Your recruiting page is live/); assert.doesNotMatch(await (await fetch(`${at}/p/${p.slug}?preview=1`)).text(), /Your recruiting page is live/);
      const home = await (await fetch(at + "/")).text(); assert.match(home, /<video[^>]+preload="none"[^>]+src="\/media\/reel\//);
      const text = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'"), pages = { "/": home };
      for (const u of ["/about", "/sports", "/parents?utm_source=fb&utm_campaign=fall", "/coaches?utm_source=fb", "/pricing", "/how-it-works"]) { const r = await fetch(at + u); assert.equal(r.status, 200, u); pages[u] = await r.text(); }
      const sports = [...new Set([...pages["/sports"].matchAll(/href="(\/sports\/[a-z-]+)"/g)].map((m) => m[1]))]; assert.equal(sports.length, 25);
      for (const u of sports) { const r = await fetch(at + u), h = await r.text(); assert.equal(r.status, 200, u); assert.equal(/Early access/.test(text(h)), u !== "/sports/basketball", u); assert.equal(/Get early access to/.test(text(h)), u !== "/sports/basketball", u); pages[u] = h; }
      assert.equal((await fetch(at + "/sports/chess")).status, 404);
      for (const [u, h] of Object.entries(pages)) assert.doesNotMatch(text(h), /\bAI\b|highest chance|guaranteed|overnight|Saturday|[Uu]nlimited automatic/, u);
      for (const u of ["/parents?utm_source=fb&utm_campaign=fall", "/coaches?utm_source=fb"]) { assert.doesNotMatch(text(pages[u]), /Using Tapd as|Player \/ Parent/); assert.match(pages[u], u.startsWith("/p") ? /Your kid has the talent/ : /Know exactly how they score/); }
      assert.match(text(pages["/parents?utm_source=fb&utm_campaign=fall"]), /Already have highlights from Hudl, YouTube, or a phone/);
      assert.match(text(pages["/coaches?utm_source=fb"]), /No Hudl account needed\. Get your opponent.s scoring plays, turnovers, fast breaks and top players in about 10 minutes\./);
      assert.match(text(pages["/"]), /Highlights ready within an hour|highlights ready within an hour/);
      for (const u of [Object.keys(pages)[4], "/sports/basketball"]) for (const x of [/Shut\s+him\s+down/, /Shut\s+her\s+down/]) assert.match(text(pages[u]), x, u);
      assert.doesNotMatch(home, /\$(799|149|79)\b|About half|\$9\.92|\$58\.25/); assert.match(text(home).replace(/\s+/g, " "), /\$119 \/year or \$19\/month/); for (const t of ["$699", "$119/year", "$349–$699/year", "Try your first game free. Finished reels from $9.", "Find the college programs that fit you.", "See all 25 sports", "Your kid has the talent. College coaches just haven&#x27;t seen it.", "Know exactly how they score before tipoff.", "Every player on your roster gets a highlight reel.", "Your parents will thank you.", "Walk into every game with a plan.", "Stop losing your nights to film.", "Shut him down.", "Shut her down.", "You develop them.", "/images/scouting/score-wide.webp", "HBCUs", "score is visible"]) assert.ok(home.replaceAll("<!-- -->", "").includes(t), t);
      const side = async (u) => (await fetch(at + u)).text(); for (const u of ["/dashboard", "/dashboard?role=player", "/dashboard?role=coach"]) assert.match(await side(u), /Upload a Game/); assert.match(await side("/dashboard?role=coach"), /Upload game film or import your roster to start tagging plays/); assert.doesNotMatch(await side("/dashboard?role=coach"), /camera roll/);
      const start = await side("/athlete?new"); for (const x of ["name", "jersey"]) assert.ok(start.includes(`name="${x}"`), x); for (const x of ["height", "gpa", "email", "grad_year"]) assert.ok(!start.includes(`name="${x}"`), `${x} is not asked for before film`);
      const room = await fetch(at + "/film-room", { redirect: "manual" }); assert.equal(room.headers.get("location"), `/games/${games[0].id}`); const studio = await side(`/games/${games[0].id}`); assert.doesNotMatch(studio, /Auto-detect|Not available yet/); assert.match(studio, /<video[^>]+poster="\/media\/game\/[^>]+preload="auto"/); for (const t of ["Play the film", "Make 16:9 Coach Reel", "Make 9:16 Social Reel", "Copy Recruiting Page Link"]) assert.equal(studio.split(t).length, 2, `one ${t}`);
      assert.equal((await fetch(`${at}/media/game/${games[0].id}?poster`)).headers.get("content-type"), "image/jpeg");
      for (const id of ["how", "panel-players", "panel-teams", "breakdown", "mission", "albums", "sports", "compare", "compare-title", "pricing", "faq"]) assert.equal(home.split(`id="${id}"`).length, 2, `one #${id} section`);
      for (const u of ["/sample?preview=1", "/sample/film"]) assert.ok(home.includes(`href="${u}"`), `the home page links to ${u}`);
      for (const u of ["/sample?preview=1", "/sample/film"]) { const r = await fetch(at + u, { redirect: "follow" }); assert.equal(r.status, 200, u); assert.doesNotMatch(r.url, /signup|login/); }
      const profile = await (await fetch(at + "/sample?preview=1")).text();
      assert.match(profile, /Maya Hill/); assert.match(profile, /Sample player/); assert.doesNotMatch(profile, /Marcus Hill/);
      const sampleRoom = await (await fetch(at + "/sample/film")).text();
      assert.match(sampleRoom, /Maya Hill/); assert.doesNotMatch(sampleRoom, /Marcus Hill/);
      for (const u of ["/", "/parents"]) assert.doesNotMatch(await (await fetch(at + u)).text(), /Marcus Hill/);
      assert.ok(home.includes("See a sample recruiting page"));
      assert.ok(home.includes("Sample reel made from stock footage."));
      assert.ok(home.includes("View Sample Recruiting Page"));
      assert.ok(home.includes("Open the sample film room"));
      assert.doesNotMatch(home, /Marcus Hill/);
      for (const x of ["vs. Hudl", "vs. Agencies", "vs. Editors"]) assert.ok(home.includes(x), x); assert.ok(!home.includes("Swipe the table")); assert.ok(!/__|\*\*/.test(home.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ")), "highlight marks are not shown as text");
      const shots = [...new Set([...home.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]))]; assert.ok(shots.length > 10); assert.ok(shots.every((u) => !/contact|credits/.test(u)));
      assert.match(pub, /\/media\/photo\//);
      for (const u of [...shots, `/media/photo/${p.id}`]) { const r = await fetch(at + u); assert.equal(r.status, 200, u); assert.match(r.headers.get("content-type"), /^image\/(jpeg|webp)$/); assert.ok((await r.arrayBuffer()).byteLength > 10_000, u); }
      assert.equal((await fetch(`${at}/media/reel/${reels[0].id}`, { headers: { Range: "bytes=0-99" } })).status, 206);
      // Finds every write route in the code, so one added later is covered too.
      const ids = { games: games[0].id, players: p.id, tags: tags[0].id, reels: reels[0].id, outreach: outreach[0].id, teams: "demo-team" };
      let tried = 0;
      for (const f of fs.readdirSync(path.join(root, "src/app"), { recursive: true }).map((x) => x.replaceAll("\\", "/")).filter((x) => x.endsWith("route.ts"))) {
        const url = "/" + f.replace("/route.ts", "").replace(/(\w+)\/\[(?:id|playerId)\]/, (_, k) => `${k}/${ids[k === "matches" ? "players" : k]}`);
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
  await check("signed-out visitors can open the sample pages and cannot change them", async () => {
    await seeded;
    const at = "http://localhost:3193", app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", "3193"], { cwd: root,
      env: { ...process.env, TAPD_DATA_DIR: path.join(work, "demo"), BUZZERCLIP_DATA_DIR: "", READ_ONLY_DEMO: "", TAPD_DEMO: "", TAPD_LOCAL_FILES: "1", RESEND_API_KEY: "", STRIPE_SECRET_KEY: "" } });
    let out = ""; app.stdout.on("data", (x) => (out += x)); app.stderr.on("data", (x) => (out += x));
    try {
      await until(async () => { try { return (await web(at + "/")).status; } catch { return 0; } }, (s) => s === 200, "sample app");
      const home = await (await web(at + "/")).text(), parents = await (await web(at + "/parents")).text();
      for (const [page, label, href] of [[home, "See a sample recruiting page", "/sample?preview=1"], [home, "View Sample Recruiting Page", "/sample?preview=1"], [home, "Open the sample film room", "/sample/film"], [parents, "See a sample recruiting page", "/sample?preview=1"]])
        assert.ok(page.includes(label) && page.includes(`href="${href}"`), label);
      assert.doesNotMatch(home, /Marcus Hill/); assert.doesNotMatch(parents, /Marcus Hill/); assert.match(home, /Maya Hill/);
      const page = await web(at + "/sample?preview=1", { redirect: "follow" });
      assert.equal(page.status, 200); assert.match(page.url, /\/p\/maya-hill/); assert.doesNotMatch(page.url, /signup|login/);
      const profile = await page.text(); assert.match(profile, /Maya Hill/); assert.match(profile, /Sample player/); assert.doesNotMatch(profile, /Marcus Hill/);
      const film = await web(at + "/sample/film", { redirect: "follow" });
      assert.equal(film.status, 200); assert.match(film.url, /\/games\//); assert.doesNotMatch(film.url, /signup|login/);
      const room = await film.text(); assert.match(room, /sample team/); assert.match(room, /Maya Hill/); assert.doesNotMatch(room, /Tag a play/); assert.doesNotMatch(room, /Marcus Hill/);
      const game = film.url.split("/games/")[1].split("?")[0];
      assert.equal((await web(`${at}/media/game/${game}`, { headers: { Range: "bytes=0-99" } })).status, 206);
      assert.equal((await web(`${at}/api/games/${game}/tags`, { method: "POST", body: "{}" })).status, 401);
    } catch (e) { throw new Error(`${e.message}\n${out.slice(-1500)}`); }
    finally { app.kill(); }
  });
  await check("deleting a game removes its files", async () => {
    await call(`/api/games/${game}`, "DELETE"); assert.ok(!fs.existsSync(path.join(work, "data/games", `${game}.mp4`)));
    assert.deepEqual(fs.readdirSync(path.join(work, "data/tmp")), [], "no temporary files left");
  });
  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error("\nFAILED:", e.message, "\n--- server log ---\n", log.slice(-2500)); process.exitCode = 1;
} finally { server.kill(); for (const s of [ai, till]) { s.close(); s.closeAllConnections(); } }
