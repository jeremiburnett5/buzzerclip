// Checks the public site the way a visitor sees it: in a real browser, signed out, on a server whose disk starts empty.
// Run: npm run build && node scripts/e2e-site.mjs   (uses Chrome or Edge; set CHROME_PATH if it's somewhere unusual)
import { execFileSync, spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const root = path.resolve(import.meta.dirname, ".."), work = path.join(root, ".testdata-clips-site"), data = path.join(work, "data");
const PORT = 3191, DEBUG = 3190, at = `http://localhost:${PORT}`, OLD = ["Marcus", "Hill"].join(" ");
fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, log = "", server, chrome, ws;
const check = async (name, fn) => { const t = Date.now(); await fn(); passed++; console.log(`ok  ${name} (${Date.now() - t}ms)`); };
const start = async () => {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(PORT)], { cwd: root, env: { ...process.env, TAPD_DATA_DIR: data, BUZZERCLIP_DATA_DIR: "", READ_ONLY_DEMO: "", TAPD_DEMO: "",
    TAPD_DEV_UNLOCK: "", TAPD_AUTOCLIP: "", ANTHROPIC_API_KEY: "", RESEND_API_KEY: "", RESEND_FROM_EMAIL: "", STRIPE_SECRET_KEY: "", SESSION_SECRET: "e2e", NEXT_PUBLIC_APP_URL: at, TAPD_OWNER_EMAIL: "Owner@example.com" } });
  for (const s of [server.stdout, server.stderr]) s.on("data", (d) => (log += d));
  for (let i = 0; i < 150; i++) { if (await fetch(at).then((r) => r.ok, () => false)) return; await wait(200); }
  throw new Error("The server didn't start");
};
const stop = () => new Promise((r) => { server.once("exit", r); server.kill(); });
const get = async (u, cookie = "") => { const r = await fetch(at + u, { headers: { cookie } }); return { status: r.status, url: r.url, html: await r.text() }; };
const post = (u, body, headers = {}) => fetch(at + u, { method: "POST", body: JSON.stringify(body), headers });
const join = async (email) => (await post("/api/auth/signup", { name: "Test", email, password: "correct horse", role: "player" })).headers.get("set-cookie").split(";")[0];
const SAMPLES = ["/sample?preview=1", "/p/maya-hill?preview=1", "/sample/film"];
const PAGES = ["/", "/how-it-works", "/parents", "/coaches", "/pricing", "/sports", "/sports/basketball", "/sports/wrestling", "/about", "/privacy", "/terms", "/contact", "/login", "/signup", "/forgot-password"];

// A small driver for the browser's own debugging port, so no extra package is needed.
let n = 0; const answers = new Map();
const cmd = (method, params = {}) => new Promise((ok, no) => { const id = ++n; answers.set(id, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params })); });
const page = async (js) => { const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "page error"); return r.result.value; };
const open = async (u, w, h) => {
  await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 }); await cmd("Page.navigate", { url: at + u });
  for (let i = 0; i < 100; i++) { await wait(100); if (await page(`return location.href.startsWith(${JSON.stringify(at)}) && document.readyState==='complete'`).catch(() => false)) break; } await wait(500);
};
const launch = async () => {
  const exe = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((f) => f && fs.existsSync(f));
  assert.ok(exe, "This check needs Chrome or Edge. Set CHROME_PATH to where it is.");
  chrome = spawn(exe, ["--headless=new", `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${path.join(work, "browser")}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let tab; for (let i = 0; i < 80 && !tab; i++) { await wait(250); tab = await fetch(`http://127.0.0.1:${DEBUG}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json(), () => null); }
  ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); ws.onmessage = (e) => { const m = JSON.parse(e.data); answers.get(m.id)?.(m); answers.delete(m.id); };
  await cmd("Page.enable");
};
// How readable an element is: its text against whatever is really painted behind it, as the 1 to 21 contrast ratio.
const CONTRAST = `const px=(c,under=[10,10,10])=>{const x=document.createElement('canvas').getContext('2d',{willReadFrequently:true});x.fillStyle='rgb('+under+')';x.fillRect(0,0,1,1);x.fillStyle=c;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data].slice(0,3)};
  const back=(e)=>{const up=[];for(let x=e;x;x=x.parentElement)up.unshift(getComputedStyle(x).backgroundColor);for(const k of e.children)if(getComputedStyle(k).position==='absolute'&&k.offsetWidth>e.offsetWidth*.8)up.push(getComputedStyle(k).backgroundColor);return up.reduce((u,c)=>px(c,u),[10,10,10])};
  const lum=(c)=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
  const contrast=(e)=>{const b=back(e),f=px(getComputedStyle(e).color,b),[hi,lo]=[lum(f),lum(b)].sort((p,q)=>q-p);return (hi+.05)/(lo+.05)};
  const shown=(e)=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';`;

try {
  await start(); await launch();
  const samples = async () => { for (const u of SAMPLES) { const r = await get(u); assert.equal(r.status, 200, u); assert.match(r.html, /Maya Hill/, u); assert.doesNotMatch(r.url, /login|signup/, u); } };
  await check("sample pages open signed out on an empty disk, and are view-only", async () => {
    await samples(); assert.match((await get("/sample/film")).url, /\/games\/sample-game/);
    for (const u of ["/media/game/sample-game", "/media/reel/sample-p3-social"]) { const r = await fetch(at + u, { headers: { Range: "bytes=0-99" } }); if (u.includes("game")) assert.equal(r.status, 206, u); await r.arrayBuffer(); }
    for (const [u, method] of [["/api/games/sample-game", "DELETE"], ["/api/games/sample-game/tags", "POST"], ["/api/players/sample-p3", "PATCH"], ["/api/players/sample-p3/page", "POST"]]) assert.ok([401, 403, 404].includes((await fetch(at + u, { method, body: "{}" })).status), `${method} ${u}`);
    assert.equal((await post("/api/promo", { code: "HILL3" })).status, 404, "the sample's $7 code isn't a real one");
    const me = await join("nosy@example.com"); for (const [u, method] of [["/api/games/sample-game", "DELETE"], ["/api/players/sample-p3/page", "POST"]]) assert.ok([403, 404].includes((await fetch(at + u, { method, body: '{"on":false}', headers: { cookie: me } })).status), `${method} ${u} signed in`);
  });
  await check("sample pages survive a restart, even one that wipes the disk", async () => {
    await stop(); await start(); await samples();
    await stop(); fs.rmSync(data, { recursive: true, force: true }); await start(); await samples();
  });
  await check("every page opens, with Privacy, Terms and Contact links, and every sample link works", async () => {
    const links = new Set();
    for (const u of [...PAGES, ...SAMPLES]) { const { status, html } = await get(u); assert.equal(status, 200, u); for (const x of ["/privacy", "/terms", "/contact"]) assert.ok(html.includes(`href="${x}"`), `${u} links to ${x}`); for (const [, h] of html.matchAll(/href="(\/sample[^"]*|\/p\/[^"]*)"/g)) links.add(h.replaceAll("&amp;", "&")); assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/g, ""), /9\.92|mailto:(?!d\.whitlock|[\w.]+@example\.)|whoever set up Tapd|Grok/i, u); }
    assert.ok(links.size >= 2); for (const u of links) { const r = await get(u); assert.equal(r.status, 200, u); assert.match(r.html, /Maya Hill/, u); }
    const lost = await get("/nothing-here"); assert.equal(lost.status, 404); assert.match(lost.html.replace(/<[^>]+>/g, ""), /This page isn(&#x27;|')t here\. ?See a sample reel or go back to the homepage\./);
    const home = (await get("/")).html; assert.match(home, /<title>Tapd \| High School Sports Highlights, Recruiting and Scouting<\/title>/); const og = home.match(/property="og:image" content="([^"]+)"/)[1].replaceAll("&amp;", "&"), pic = await fetch(og); assert.equal(pic.status, 200, og); assert.match(pic.headers.get("content-type"), /image\/png/);
  });
  await check("the old sample athlete's name is gone, from pages and from the code", async () => {
    for (const u of [...PAGES, ...SAMPLES, "/outreach/sample-p3", "/athlete/sample-p3"]) assert.ok(!(await get(u)).html.includes(OLD), u);
    const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "src", "sample", "scripts", "public", "README.md", "THIRD_PARTY.md"], { cwd: root, encoding: "utf8" }).split("\n").filter((f) => f && f !== "scripts/e2e.mjs" && fs.existsSync(path.join(root, f)) && /\.(tsx?|mjs|json|md|css|txt|svg)$/.test(f));
    assert.ok(files.length > 100); assert.deepEqual(files.filter((f) => fs.readFileSync(path.join(root, f), "utf8").includes(OLD)), []);
  });
  await check("picking Coach / Team makes Scout Our Next Opponent the one orange button", async () => {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      await open("/", w, h);
      const hero = `${CONTRAST} const s=document.querySelector('main section'); const orange=[...s.querySelectorAll('a')].filter(e=>shown(e)&&back(e).join()==='255,77,26').map(e=>({text:e.textContent.trim(),c:contrast(e),inView:e.getBoundingClientRect().bottom<=innerHeight})); const links=[...s.querySelectorAll('a')].filter(shown).map(e=>e.textContent.trim()+'|'+e.getAttribute('href')); return {orange,links,reel:shown(s.querySelector('video')),tiles:[...s.querySelectorAll('li img')].filter(shown).length,wide:document.documentElement.scrollWidth};`;
      const player = await page(hero); assert.deepEqual(player.orange.map((x) => x.text), ["Get Their Highlight Reel"]); assert.ok(player.reel, "the sample reel shows"); assert.ok(player.links.includes("See a sample recruiting page|/sample?preview=1")); assert.equal(player.links.length, 2);
      await page(`[...document.querySelectorAll('main section button')].find(b=>b.textContent.trim()==='Coach / Team').click(); await new Promise(r=>setTimeout(r,700));`);
      const coach = await page(hero); assert.deepEqual(coach.orange.map((x) => x.text), ["Scout Our Next Opponent"], `${w}px`); assert.ok(coach.orange[0].c >= 4.5 && coach.orange[0].inView, JSON.stringify(coach.orange)); assert.ok(coach.links.includes("Open the sample film room|/sample/film")); assert.equal(coach.tiles, 4, "album pictures"); assert.ok(coach.wide <= w);
    }
  });
  await check("the basketball coach button is readable", async () => {
    for (const [w, h] of [[390, 844], [1440, 900]]) for (const u of ["/sports/basketball", "/how-it-works"]) {
      await open(u, w, h); const c = await page(`${CONTRAST} return [...document.querySelectorAll('main a')].filter(e=>shown(e)&&/Scout Our Next Opponent|Coach/.test(e.textContent)&&e.classList.contains('btn')).map(contrast)`);
      assert.ok(c.length, `${u} has a coach button`); for (const x of c) assert.ok(x >= 7, `${u} at ${w}px: ${x.toFixed(1)}`);
    }
  });
  await check("every button and badge is readable, and nothing runs off a phone", async () => {
    for (const [w, h] of [[390, 844], [1440, 900]]) for (const u of ["/", "/coaches", "/parents", "/pricing", "/sports/basketball", "/signup", "/login", "/contact", "/sample?preview=1"]) {
      await open(u, w, h); const r = await page(`${CONTRAST} const all=[...document.querySelectorAll('a.btn,button,[class*="bg-accent"]')].filter(e=>shown(e)&&e.textContent.trim()&&!e.disabled&&!e.closest('video')); return {dim:all.map(e=>[e.textContent.trim().slice(0,30),+contrast(e).toFixed(1)]).filter(x=>x[1]<4.5),wide:document.documentElement.scrollWidth<=innerWidth,purple:all.filter(e=>{const [r,g,b]=back(e);return b>r+40&&b>g+60}).length,small:[...document.querySelectorAll('footer a,header a,header button,main dd a,[role=tab]')].filter(e=>shown(e)&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent.trim())}`);
      assert.deepEqual(r, { dim: [], wide: true, purple: 0, small: [] }, `${u} at ${w}px`);
    }
  });
  await check("contact form: saved, spam caught, rate limited, and read only by the owner", async () => {
    const good = { name: "Dana Cole", email: "dana@example.com", who: "parent", message: "How do I delete film?" }, from = (ip) => ({ "x-forwarded-for": ip }), d = new Database(path.join(data, "tapd.db")), count = () => d.prepare("SELECT count(*) n FROM contact_messages").get().n;
    for (const bad of [{ name: "" }, { email: "x" }, { who: "fan" }, { message: "" }]) assert.equal((await post("/api/contact", { ...good, ...bad }, from("1.1.1.1"))).status, 400);
    assert.equal((await post("/api/contact", { ...good, website: "http://spam" }, from("1.1.1.1"))).status, 200); assert.equal(count(), 0, "the trap is dropped quietly");
    for (let i = 0; i < 5; i++) assert.equal((await post("/api/contact", good, from("2.2.2.2"))).status, 200); assert.equal((await post("/api/contact", good, from("2.2.2.2"))).status, 429); assert.equal(count(), 5);
    const { id } = d.prepare("SELECT id FROM contact_messages").get(), owner = await join("owner@example.com"), other = await join("other@example.com");
    for (const c of ["", other]) { const r = await get("/admin/messages", c); assert.ok(r.status === 404 || /login/.test(r.url), `${r.status}`); assert.doesNotMatch(r.html, /How do I delete film/); assert.equal((await fetch(`${at}/api/contact/${id}`, { method: "DELETE", headers: { cookie: c } })).status, 404); }
    const inbox = await get("/admin/messages", owner); assert.equal(inbox.status, 200); for (const x of ["Dana Cole", "dana@example.com", "How do I delete film?"]) assert.ok(inbox.html.includes(x), x); assert.match(inbox.html, /[Pp]arent/);
    assert.equal((await fetch(`${at}/api/contact/${id}`, { method: "DELETE", headers: { cookie: owner } })).status, 200); assert.equal(count(), 4); d.close();
  });
  console.log(`\n${passed} checks passed`);
} catch (e) { console.error("\nFAILED:", e.message, "\n--- server log ---\n", log.slice(-1500)); process.exitCode = 1; }
finally { ws?.close(); chrome?.kill(); server?.kill(); }
