// Measures how well automatic clipping does on part of a real game, against plays tagged by hand.
//   npm run eval:autoclip -- --game <game id> --start 10:00 --minutes 15
//   npm run eval:autoclip -- --video game.mp4 --tags tags.json --target-jersey 23 --target-color white
//   npm run eval:autoclip -- --mode scout --video game.mp4 --tags tags.json --target-color white --start 10:00 --minutes 10
// It runs the same code as the app and spends real money, so it says how much first and stops at --max-usd.
import { registerHooks } from "node:module";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import Database from "better-sqlite3";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  return next(spec.startsWith("./") && !path.extname(spec) && ctx.parentURL?.includes("/src/lib/") ? `${spec}.ts` : spec, ctx);
} });
const root = path.resolve(import.meta.dirname, "..");
const stop = (why) => { console.error(why); process.exit(1); };
let args;
try {
  args = parseArgs({ options: { game: { type: "string" }, video: { type: "string" }, tags: { type: "string" }, start: { type: "string", default: "0" }, minutes: { type: "string", default: "15" }, mode: { type: "string", default: "highlights" },
    models: { type: "string" }, "target-jersey": { type: "string" }, "target-color": { type: "string" }, within: { type: "string", default: "3" }, "max-usd": { type: "string", default: "3" }, "scoreboard": { type: "string", default: "on" }, out: { type: "string" }, yes: { type: "boolean", default: false } } }).values;
} catch (e) { stop(e.message); }

const [{ env, envNumber }, { asker, askTokens, OverBudget, picTokens, worstCost, hopeless }, { costOf }, sports, plays, { probe }, { atOnce, cutsAtOnce, workers }, { watchBoard }, { finder, geminiModel, mergeMakes, pieceCost, pieces, Refused, watch }] =
  await Promise.all(["env", "model", "cost", "sports", "plays", "ffmpeg", "pool", "board", "gemini"].map((f) => import(`../src/lib/${f}.ts`)));
const { check, checkEvent, chunks, pace, recheck, sampled, frameSize, jerseyOf, labelsOf, mergeEvents, mergeFinds, rank, recheckFind, scan, scout, toCheck, scoredEvents, scoredFinds, eventShots, findShots, labelMake, mergeShots, oneEach, settleShot, shotChunks, shotEvents, shotFinds, shotTimes, shots, unlabeled } = plays;
const HOW = finder(), SPORT = sports.autoclipFor("Basketball"), scouting = args.mode === "scout";
if (!["highlights", "scout"].includes(args.mode)) stop('--mode is "highlights" or "scout".');
if (!process.env.ANTHROPIC_API_KEY && env("AI") !== "on") stop("This needs an Anthropic key. Put ANTHROPIC_API_KEY in .env.local, then run it again.");

const seconds = (s) => { const n = String(s).split(":").map(Number); if (n.length > 3 || n.some((x) => !Number.isFinite(x) || x < 0)) stop(`"${s}" isn't a time. Use minutes and seconds, like 10:00.`); return n.reduce((a, b) => a * 60 + b, 0); };
const number = (name) => { const n = Number(args[name]); if (!Number.isFinite(n) || n <= 0) stop(`--${name} has to be a number above 0.`); return n; };
const within = number("within"), cap = number("max-usd"), HAIKU = "claude-haiku-5-5", SONNET = env("AUTOCLIP_VERIFY_MODEL") || "claude-sonnet-5-6", OPUS = env("AI_MODEL") || "claude-opus-5-6";
const names = (args.models ?? (scouting ? "hybrid" : "haiku,hybrid")).split(",").map((m) => m.trim()).filter(Boolean);
for (const m of names) if (!["haiku", "hybrid", "opus"].includes(m)) stop(`"${m}" isn't one of haiku, hybrid or opus.`);
if (scouting && names.includes("opus")) stop("The old single-pass settings never looked for scouting plays, so opus only works for highlights.");

// The film, the hand tags, and who to look for.
let file = args.video && path.resolve(args.video), hand = [], roster = "", jersey = jerseyOf(args["target-jersey"]), color = args["target-color"] ?? "";
if (args.game) {
  const data = path.resolve(root, env("DATA_DIR") || "data"), old = path.join(data, "buzzerclip.db"), at = fs.existsSync(old) ? old : path.join(data, "tapd.db");
  if (!fs.existsSync(at)) stop("There is no Tapd data on this computer yet.");
  const d = new Database(at, { readonly: true }), g = d.prepare("SELECT * FROM games WHERE id=?").get(args.game);
  if (!g?.file) stop("No finished game has that id. It's the last part of the Film Room's address.");
  file ??= path.join(data, "games", g.file); color ||= g.target_color; if (!scouting) jersey ||= g.target_jersey;
  roster = scouting ? "" : d.prepare("SELECT jersey FROM players WHERE team_id=?").all(g.team_id).map((p) => p.jersey).filter(Boolean).join(", ");
  // Only what a person tagged counts. Plays the AI made would be marking its own work.
  if (scouting) {
    hand = d.prepare("SELECT t, labels, shot, turnover, jersey FROM scout_clips WHERE game_id=? AND source='manual' AND hidden=0").all(g.id).map((c) => ({ ...c, labels: JSON.parse(c.labels) })).filter((c) => c.labels.length);
    if (!hand.length && g.clip_mode === "scout") hand = d.prepare("SELECT t, type FROM tags WHERE game_id=? AND source<>'ai' AND type IN ('three','finish','turnover')").all(g.id).map((t) => ({ t: t.t, labels: [t.type === "turnover" ? "turnover" : "scoring"], shot: t.type === "three" ? "three" : "" }));
  } else hand = d.prepare("SELECT x.t, x.type, coalesce(p.jersey,'') jersey FROM tags x LEFT JOIN players p ON p.id=x.player_id WHERE x.game_id=? AND x.source<>'ai'").all(g.id);
  d.close();
}
if (args.tags) try { hand = JSON.parse(fs.readFileSync(args.tags, "utf8")); } catch (e) { stop(`${args.tags} couldn't be read: ${e.message}`); }
if (!file) stop("Pick a game with --game <id>, or a file with --video and --tags.");
if (!Array.isArray(hand)) stop("The tags file has to be a list. See the README for an example.");
if (!fs.existsSync(file)) stop(`${file} isn't there.`);
hand = hand.map((h, i) => {
  const t = typeof h.t === "number" ? h.t : seconds(h.t), labels = labelsOf(h.labels ?? (h.label ? [h.label] : [h.type]));
  if (scouting ? !labels.length : !sports.isPlayType(h.type)) stop(`Tag ${i + 1} has no ${scouting ? `label this knows. Use ${sports.SCOUT_LABELS.map((l) => l.id).join(", ")}` : `play type this knows. Use ${sports.PLAY_TYPES.map((p) => p.id).join(", ")}`}.`);
  return { t, type: h.type, labels, shot: h.shot ?? "", jersey: jerseyOf(h.jersey) };
});
if (scouting && !color) stop("Say which team to scout with --target-color.");
if (!scouting && !jersey && !color) stop("Say who to look for with --target-jersey, --target-color or both.");

const p = await probe(file), film = { file, duration: p.duration, width: p.width, height: p.height }, from = seconds(args.start), to = Math.min(film.duration, from + number("minutes") * 60), hours = (to - from) / 3600;
if (from >= film.duration - 5) stop("That start is past the end of the video.");
const target = { mode: scouting ? "scout" : jersey ? "player" : "team", jersey: scouting ? "" : jersey, color: color.toLowerCase(), roster };
// In a player's highlights, ordinary rebounds and turnovers aren't looked for, so they don't count as missed.
const finds = SPORT.highlights.finds;
const skipped = hand.filter((h) => h.t >= from && h.t <= to && !scouting && (!finds.includes(h.type) || (target.mode === "player" && h.jersey && h.jersey !== jersey))).length;
const truth = hand.filter((h) => h.t >= from && h.t <= to && (scouting || (finds.includes(h.type) && (target.mode !== "player" || !h.jersey || h.jersey === jersey))));
if (!truth.length) stop(`There are no hand tags between ${from}s and ${Math.round(to)}s${args.game ? ". Tag that part of the game in the Film Room first" : ""}.`);

console.log("Looking for timeouts and slow play");
const paceBegan = Date.now();
film.times = await pace(film, from, to).catch(() => undefined);
const paceMs = Date.now() - paceBegan;
// The most it could cost: every request at its longest answer, and every check used.
const set = scouting ? SPORT.scouting : SPORT.highlights, most = scouting ? envNumber("SCOUT_MAX_VERIFY", 60) : envNumber("AUTOCLIP_MAX_VERIFY", 60), parts = chunks(film, SPORT, scouting, from, to);
const words = (s) => ({ pics: [], prompt: s, schema: {} }), scanMax = parts.reduce((n, c) => n + worstCost(HAIKU, sampled(film, set.scan.fps, c.start, c.end).length * picTokens(...frameSize(film, set.scan.width)) + askTokens(words(set.scanPrompt(target))) + 800, 8000), 0);
const v = set.verify, size = (long) => picTokens(...frameSize(film, long)), pics = (near, far) => (v.near.length + 1) * size(near) + v.far.length * size(far) + 3 * picTokens(448, 448) + 3000;
const own = (model) => (model === HAIKU ? pics(v.sharpWidth, v.width) : pics(v.width, v.farWidth));
// The small model looks up to twice and reads two sets of crops. After that the stronger one may look at the play, the crops or both.
const checkMax = (model) => most * (worstCost(model, own(model), 6000) + (model === HAIKU ? 0 : 2 * worstCost(HAIKU, own(HAIKU), 6000) + 4 * worstCost(HAIKU, 12 * picTokens(448, 448) + 1500, 3000) + worstCost(HAIKU, 17 * picTokens(...frameSize(film, 1280)) + 1500, 5000) + 2 * worstCost(model, 12 * picTokens(448, 448) + 1500, 3000) + worstCost(model, 17 * picTokens(...frameSize(film, 960)) + 1500, 5000)));
// With no scoreboard there is a second pass, two pictures a second, and a close look at the hoop for every shot, about two a minute.
const hoopParts = shotChunks(film, SPORT, from, to), shotMax = hoopParts.reduce((n, c) => n + worstCost(HAIKU, shotTimes(film, 2, c.start, c.end).length * picTokens(...frameSize(film, 1280)) + 2000, 8000), 0) + ((to - from) / 30) * (worstCost(SONNET, 40 * picTokens(448, 448), 5000) + worstCost(SONNET, 11 * picTokens(...frameSize(film, 960)), 5000));
const OLD = { every: 3, batch: 40, width: 640 }, oldMax = Math.ceil((to - from) / OLD.every / OLD.batch) * worstCost(OPUS, OLD.batch * picTokens(...frameSize(film, OLD.width)) + 1500, 16000);
const filmParts = HOW === "gemini" ? pieces(from, to) : [], findMax = HOW === "gemini" ? filmParts.reduce((n, c) => n + pieceCost(target, c.end - c.start), 0) + ((to - from) / 30) * 2 * worstCost(SONNET, 17 * picTokens(...frameSize(film, 960)), 5000) : HOW ? shotMax : 0;
const highest = (names.some((n) => n !== "opus") ? scanMax + findMax : 0) + (names.includes("haiku") ? checkMax(HAIKU) : 0) + (names.includes("hybrid") ? checkMax(SONNET) : 0) + (names.includes("opus") ? oldMax : 0);
console.log(`${path.basename(file)}, ${Math.round((to - from) / 6) / 10} minutes from ${args.start}. ${truth.length} hand tags to find${skipped ? ` (${skipped} left out, since this doesn't look for them)` : ""}.`);
console.log(`Models: ${names.join(", ")}. Still frames from the video go to Anthropic.${HOW === "gemini" ? ` With no scoreboard, the video itself goes to Google (${geminiModel()}).` : ""}`);
console.log(`Estimated maximum cost: $${Math.min(highest, cap).toFixed(2)}${highest > cap ? ` (it would be up to $${highest.toFixed(2)} without the --max-usd limit)` : ""}. It usually costs much less.`);
if (!args.yes) {
  if (!process.stdin.isTTY) stop("Add --yes to run without being asked.");
  const rl = createInterface({ input: process.stdin, output: process.stdout }), yes = await rl.question("Go ahead? (y/n) "); rl.close();
  if (!/^y(es)?$/i.test(yes.trim())) stop("Nothing was sent.");
}

/** Counts money like the app does, with one limit over everything this run does. */
let held = 0;
const spent = [];
const till = (who) => ({ hold(stage, model, usd) {
  if (held + spent.reduce((n, s) => n + s.usd, 0) + usd > cap) throw new OverBudget();
  held += usd;
  return (uses) => { held -= usd; if (uses === "keep") spent.push({ who, stage, model, input: 0, output: 0, usd }); else for (const u of uses ?? []) spent.push({ who, stage, model: u.model, input: u.input + (u.cacheRead ?? 0) + (u.cacheWrite ?? 0), output: u.output, usd: costOf(u.model, u) }); };
} });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tapd-eval-")), notes = [];
/** Several at a time, like the app. */
async function each(list, fn) {
  let next = 0, enough = true;
  await Promise.all(Array.from({ length: workers() }, async () => { while (enough && next < list.length) { const i = next++; try { await fn(list[i], i); } catch (e) {
    if (e instanceof OverBudget) enough = false; else if (e instanceof Refused) throw e; else if (hopeless(e)) throw new Error(`Anthropic refused the request: ${e.message}`); else notes.push(`One request failed: ${e.message}`); } } }));
  if (!enough) notes.push(`Stopped at the $${cap} limit, so the numbers below cover less than the whole stretch.`);
}
/** Where the time goes: each request's upload and wait, and each batch of pictures cut. */
const calls = [], cuts = [];
let phase = "scan";
film.onCut = (s) => cuts.push({ phase, seconds: s });
const askers = {}, answers = [], timed = (who) => { const ask = (askers[who] ??= asker(till(who), { onCall: (c) => calls.push({ who, ...c }) })); return async (stage, a) => { const r = await ask(stage, a); answers.push({ who, stage, model: a.model, effort: a.effort, from: a.pics[0]?.label, ask: stage === "scan" ? "" : a.prompt.slice(0, 700), ...r }); return r; }; };
const where = (who, model) => ({ film, dir, sport: SPORT, target, model, ask: timed(who) }), took = {};

/** The settings the app used before: one pass, a small frame every 3 seconds, 40 to a request. */
async function single() {
  const out = [], [w, h] = frameSize(film, OLD.width), ask = asker(till("opus")), groups = [];
  for (let t = from; t < to; t += OLD.every * OLD.batch) groups.push(t);
  await each(groups, async (start) => {
    const at = fs.mkdtempSync(path.join(dir, "old-"));
    await new Promise((ok, no) => { const c = spawn(process.env.FFMPEG_PATH || "ffmpeg", ["-loglevel", "error", "-ss", String(start), "-t", String(Math.min(to, start + OLD.every * OLD.batch) - start), "-i", file, "-an", "-vf", `fps=1/${OLD.every}:start_time=0:round=up,scale=${w}:${h}`, "-q:v", "4", path.join(at, "%05d.jpg")], { stdio: "inherit" }); c.on("error", no); c.on("close", (n) => (n ? no(new Error("FFmpeg stopped.")) : ok())); });
    const pics = fs.readdirSync(at).sort().map((f, i) => ({ label: `${start + i * OLD.every}s`, data: fs.readFileSync(path.join(at, f)).toString("base64"), w, h }));
    const { data } = await ask("scan", { model: OPUS, pics, max: 16000, effort: "medium",
      prompt: `These are frames from a Basketball game, one every ${OLD.every} seconds, each labeled with its time. List the plays a coach would want to review. Only include plays the frames actually support; an empty list is a fine answer. "three" is a made three, "finish" any other made basket, "defense" a stop that isn't a steal or block, "big" a standout play. Our roster's jersey numbers: ${roster || "unknown"}.`,
      schema: { type: "object", additionalProperties: false, required: ["plays"], properties: { plays: { type: "array", items: { type: "object", additionalProperties: false, required: ["seconds", "type", "jersey", "note"],
        properties: { seconds: { type: "number" }, type: { type: "string", enum: sports.PLAY_TYPES.map((x) => x.id) }, jersey: { type: "string" }, note: { type: "string" } } } } } } });
    // It couldn't say which team a play was by, so a number that isn't ours is the only sign that it's someone else's.
    for (const x of data?.plays ?? []) if (finds.includes(x.type) && (target.mode !== "player" || !x.jersey || jerseyOf(x.jersey) === jersey)) out.push({ t: x.seconds, type: x.type, jersey: jerseyOf(x.jersey), loc: null });
  });
  return out;
}

const results = {};
let board = null, boardMs = 0, raw = [], tries = null, settledShots = [], makes = null, unread = false;
try {
  let seen = [];
  if (names.some((n) => n !== "opus")) {
    const began = Date.now(), again = [], got = [], see = scouting ? scout : scan;
    const score = args.scoreboard === "off" ? null : watchBoard(film, from, to), reading = score?.board.then((b) => { boardMs = Date.now() - began; return b; }, (e) => { notes.push(`The scoreboard couldn't be read: ${e.message}`); return null; }) ?? null;
    // Like the app: nothing is paid for until a scoreboard has been seen.
    const look = HOW === "claude" || (await score?.sighted) === "yes";
    if (look) await each(parts, async (c, i) => { console.log(`Looking through part ${i + 1} of ${parts.length}`); const r = await see(where("scan", HAIKU), c.start, c.end); if (r.refused) again.push(c); got[i] = r.found; });
    // In film order, whichever part came back first, so two runs merge the same way.
    seen = got.flat();
    await each(again, async (c) => { seen.push(...(await see(where("scan", SONNET.includes("haiku") ? "claude-sonnet-5-6" : SONNET), c.start, c.end)).found); });
    seen = scouting ? mergeEvents(seen, set.same) : mergeFinds(seen, set.same);
    raw = structuredClone(seen); board = await reading;
    console.log(board ? `Scoreboard: read for free, ${board.changes.length} changes` : "Scoreboard: none to follow");
    const held = board ? (scouting ? scoredEvents(seen, board, film.duration, set.clip) : scoredFinds(seen, board, film.duration)) : seen;
    unread = !HOW && !board;
    if (unread) { seen = []; notes.push("There's no scoreboard to read in this film, so the app wouldn't search it."); }
    else if (held === seen && HOW === "gemini") {
      const got = [];
      console.log(`Gemini is watching the video, in ${filmParts.length} parts`);
      await each(filmParts, async (c, i) => { got[i] = await watch({ film, dir, target, till: till("scan"), onCall: (x) => calls.push({ who: "scan", ...x }) }, c.start, c.end); });
      makes = got; tries = mergeMakes(got.flat());
      console.log(`${tries.length} baskets and free throws to label`);
    } else if (held === seen && HOW) {
      const got = [], others = (scouting ? eventShots : findShots)(seen);
      console.log(`Listing every shot, in ${hoopParts.length} parts`);
      await each(hoopParts, async (c, i) => { got[i] = (await shots(where("scan", HAIKU), c.start, c.end)).found; });
      tries = mergeShots(got.flat(), others, SPORT.shots.same);
      console.log(`${tries.length} shots to look at`);
    } else seen = held;
    if (!scouting) seen.sort((a, b) => rank(b, target) - rank(a, target));
    took.scan = Date.now() - began + paceMs;
  }
  for (const name of names) {
    const began = Date.now(), found = [];
    phase = name;
    if (name === "opus") found.push(...await single());
    else {
      const model = name === "haiku" ? HAIKU : SONNET, list = scouting ? toCheck(seen) : seen, todo = list.filter((f) => !tries || scouting && !f.labels.some((l) => ["scoring", "allowed", "freethrow"].includes(l)) || !scouting && !["three", "finish"].includes(f.type)).slice(0, most), dropped = new Set(), better = new Map();
      console.log(`${name}: checking ${todo.length} plays`);
      await each(todo, async (f) => { const v = await (scouting ? (name === "hybrid" ? recheck(where(name, model), HAIKU, f) : checkEvent(where(name, model), f)) : name === "hybrid" ? recheckFind(where(name, model), HAIKU, f) : check(where(name, model), f)); if (!v) return; if (scouting ? !v.real : !v.keep || v.mine === "no") dropped.add(f); else better.set(f, { ...f, ...v }); });
      let made = [];
      if (tries) {
        const went = [];
        if (HOW === "gemini") {
          const done = new Map();
          await each(tries, async (s) => { const m = await labelMake(where(name, model), HAIKU, s); done.set(s, m); });
          made = tries.flatMap((s) => { const m = done.has(s) ? done.get(s) : s.ours || s.kind !== "freethrow" ? unlabeled(s) : null; settledShots.push({ name, ...s, made: m }); return m ? [m] : []; });
        } else await each(tries, async (s, i) => { const m = await settleShot(where(name, model), HAIKU, s); settledShots.push({ name, ...s, made: m }); if (m) went[i] = { shot: s.t, made: m }; });
        if (HOW !== "gemini") made = oneEach(went.filter(Boolean)).map((x) => x.made);
      }
      if (scouting) { const left = seen.filter((f) => !dropped.has(f)).map((f) => better.get(f) ?? f); found.push(...(tries ? shotEvents(left, made, film.duration, set.clip) : left)); }
      // Unchecked plays sit under "More possible plays" in the app, so they don't count as found.
      else found.push(...mergeFinds([...better.values(), ...shotFinds(made, target).filter((f) => f.mine !== "no")], set.same));
    }
    took[name] = Date.now() - began;
    results[name] = score(found.filter((f) => f.t >= from && f.t <= to), name);
  }
} catch (e) { stop(e.message); } finally { fs.rmSync(dir, { recursive: true, force: true }); }

/** Seconds for the whole film on a faster line: each step takes as long as its narrowest part, plus the slowest single request at the end. */
function whole(name, { mbit, cutters, slower }) {
  const by = film.duration / (to - from), sum = (l, k) => l.reduce((n, x) => n + x[k], 0), top = (l, k) => l.reduce((n, x) => Math.max(n, x[k]), 0);
  return (paceMs / 1000) * by * slower + ["scan", name].reduce((n, who) => {
    const c = calls.filter((x) => x.who === who), p = cuts.filter((x) => x.phase === who), chain = who === "scan" ? 1 : 3;
    return n + Math.max((sum(p, "seconds") * by * slower) / cutters, (sum(c, "mb") * 8 * by) / mbit, (sum(c, "wait") * by) / atOnce()) + chain * (top(p, "seconds") * slower + (top(c, "mb") * 8) / mbit + top(c, "wait"));
  }, 0);
}

/** Pairs each hand tag with the nearest find of the same kind. One find can't answer for two tags. */
function pair(tags, found) {
  const pairs = tags.flatMap((h) => found.map((f) => ({ h, f, off: Math.abs(h.t - f.t) }))).filter((x) => x.off <= within).sort((a, b) => a.off - b.off), h = new Set(), f = new Set(), out = [];
  for (const x of pairs) if (!h.has(x.h) && !f.has(x.f)) { h.add(x.h); f.add(x.f); out.push(x); }
  return out;
}
function score(found, name) {
  const mine = spent.filter((s) => s.who === name || (s.who === "scan" && name !== "opus")), sum = (k) => mine.reduce((n, s) => n + s[k], 0), usd = sum("usd"), ms = took[name] + (name === "opus" ? 0 : took.scan);
  const cost = { tokensIn: sum("input"), tokensOut: sum("output"), usd, usdPerHour: usd / hours, usdFullGame: (usd / hours) * film.duration / 3600, seconds: ms / 1000 };
  const right = (pairs, key, known) => { const n = pairs.filter((x) => known(x.h)); return n.length ? { right: n.filter((x) => x.f[key] === x.h[key]).length, of: n.length } : null; };
  if (scouting) {
    const categories = Object.fromEntries(sports.SCOUT_LABELS.map(({ id }) => { const a = truth.filter((h) => h.labels.includes(id)), b = found.filter((f) => f.labels.includes(id)), ok = pair(a, b); return [id, { found: ok.length, missed: a.length - ok.length, extra: b.length - ok.length }]; }));
    const all = pair(truth, found);
    return { categories, shot: right(all, "shot", (h) => h.shot && h.shot !== "unknown"), jersey: right(all, "jersey", (h) => h.jersey), cost, events: found };
  }
  const ok = pair(truth, found);
  return { found: ok.length, missed: truth.length - ok.length, extra: found.length - ok.length, sameType: right(ok, "type", (h) => h.type), jersey: right(ok, "jersey", (h) => h.jersey), located: { right: found.filter((f) => f.loc && f.loc.conf >= 0.5).length, of: found.length }, cost, events: found };
}

const of = (x) => (x ? `${x.right} of ${x.of}` : "-"), money = (n) => `$${n.toFixed(3)}`, rows = {};
for (const [name, r] of Object.entries(results)) {
  const c = { "tokens in": r.cost.tokensIn, "tokens out": r.cost.tokensOut, cost: money(r.cost.usd), "cost per hour": money(r.cost.usdPerHour), "full game (est.)": money(r.cost.usdFullGame), "time taken": `${Math.round(r.cost.seconds)}s`, 'marked "Check this"': r.events.filter((e) => e.confidence < sports.UNSURE).length };
  rows[name] = scouting ? { "right shot type": of(r.shot), "right jersey": of(r.jersey), ...c } : { found: r.found, missed: r.missed, extra: r.extra, "right play type": of(r.sameType), "right jersey": of(r.jersey), "player located": of(r.located), ...c };
  if (scouting) { console.log(`\n${name}`); console.table(r.categories); }
}
// Turned on its side, so it fits a normal window.
console.log(); console.table(Object.fromEntries(Object.keys(Object.values(rows)[0]).map((k) => [k, Object.fromEntries(Object.entries(rows).map(([n, r]) => [n, r[k]]))])));
const last = names.findLast((n) => n !== "opus"), stages = {};
if (last) {
  for (const who of ["scan", last]) {
    const c = calls.filter((x) => x.who === who), sum = (k) => Math.round(c.reduce((n, x) => n + x[k], 0));
    stages[who === "scan" ? "first look" : "second looks"] = { "time taken": `${Math.round((took[who] - (who === "scan" ? paceMs : 0)) / 1000)}s`, requests: c.length, cutting: `${Math.round(cuts.filter((x) => x.phase === who).reduce((n, x) => n + x.seconds, 0))}s`, uploading: `${sum("upload")}s`, MB: sum("mb"), "AI wait": `${sum("wait")}s`, queued: `${sum("queued")}s`, retries: sum("retries") };
  }
  console.log(`\nWhere the time went. Up to ${atOnce()} requests and ${cutsAtOnce()} cuts ran at once, so all but "time taken" are added up over parallel work. Looking for quiet stretches took ${Math.round(paceMs / 1000)}s.`);
  console.table(stages);
}
const minutes = (s) => `${(s / 60).toFixed(1)} minutes`, fullGame = last && { thisComputer: whole(last, { mbit: 100, cutters: cutsAtOnce(), slower: 1 }), smallServer: whole(last, { mbit: 100, cutters: 2, slower: 2 }) };
if (last) console.log(`Estimated time for the full ${Math.round(film.duration / 60)}-minute video at 100 Mbit/s: ${minutes(fullGame.thisComputer)} if the server cuts pictures as fast as this computer, ${minutes(fullGame.smallServer)} on a small one with 2 cuts at once at half the speed.`);
console.log(`Looked at ${sampled(film, set.scan.fps, from, to).length} of ${Math.ceil(to - from)} seconds, and sent ${Math.round(calls.reduce((n, c) => n + c.mb, 0))} MB of pictures.`);
console.log(`A find counts when it's within ${within} seconds of a hand tag${scouting ? " with the same label" : ""}. haiku and hybrid share one first look, so its cost is in both columns. Spent in all: ${money(spent.reduce((n, s) => n + s.usd, 0))}.`);
for (const n of new Set(notes)) console.log(n);
const out = path.resolve(args.out ?? `eval-${args.mode}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`);
fs.writeFileSync(out, JSON.stringify({ video: path.basename(file), from, to, within, target, truth, results, spent, calls, cuts, stages, fullGame, board: board && { changes: board.changes, seconds: boardMs / 1000 }, firstLook: raw, finder: HOW, watched: makes, shots: settledShots, answers, notes }, null, 2));
console.log(`Details saved to ${out}`);
