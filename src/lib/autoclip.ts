import "server-only";
import fsp from "node:fs/promises";
import path from "node:path";
import { aiEnabled } from "./ai";
import { all, db, dirs, newId, one, run } from "./db";
import { env, envNumber } from "./env";
import { enqueueAi } from "./ffmpeg";
import { asker, hopeless, OverBudget, tooBusy, type Asker, type Till } from "./model";
import { costOf } from "./cost";
import { playsFailed, playsReady } from "./notify";
import { check, chunks, FilmGone, mergeEvents, mergeFinds, pace, rank, readable, readJersey, recheck, scan, scout, toCheck, type Event, type Film, type Find, type Loc } from "./plays";
import { workers } from "./pool";
import { autoclipFor, playType, UNSURE, type ScoutLabel, type Sport, type Target } from "./sports";
import { clock, type Candidate, type Game, type Player } from "./types";
import { follow, visionOn } from "./vision";

// Finds plays in the background: a quick look at the whole game, then a closer look at what it turned up.
// Each stretch of film and each play is a row in ai_jobs, so a restart loses at most the few being worked on.

export const SCAN_MODEL = "claude-haiku-5-5";
export const verifyModel = () => env("AUTOCLIP_VERIFY_MODEL") || "claude-sonnet-5-6";
/** The switch for all automatic play finding. An API key alone isn't enough. */
export const autoclipOn = () => /^(on|1|true|yes)$/i.test((env("AUTOCLIP") ?? "").trim()) && aiEnabled();
/** Whether games of this sport can be searched here. */
export const findable = (sport: string) => autoclipOn() && !!autoclipFor(sport);

const perGame = () => envNumber("AUTOCLIP_MAX_USD_PER_GAME", 3);
const perMonth = () => envNumber("AUTOCLIP_GAMES_PER_MONTH", 10);
const month = () => new Date().toISOString().slice(0, 7);

/** What a game, or an account in one month ("2026-12"), has cost in AI calls. Never send this to a customer. */
export const gameCost = (id: string) => one<{ n: number }>("SELECT coalesce(sum(usd),0) n FROM ai_usage WHERE game_id=?", id)!.n;
export const accountCost = (userId: string, when = month()) => one<{ n: number }>("SELECT coalesce(sum(usd),0) n FROM ai_usage WHERE userId=? AND substr(created_at,1,7)=?", userId, when)!.n;

/** The game's spending cap. Money is set aside before each call, so calls running side by side can't pass it together. */
function till(gameId: string, userId: string | null): Till {
  const add = (stage: string, model: string, usd: number, t = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }) => {
    const id = newId();
    run("INSERT INTO ai_usage (id,game_id,userId,stage,model,input,output,cache_read,cache_write,usd) VALUES (?,?,?,?,?,?,?,?,?,?)", id, gameId, userId, stage, model, t.input, t.output, t.cacheRead, t.cacheWrite, usd);
    return id;
  };
  return { hold(stage, model, usd) {
    if (gameCost(gameId) + usd > perGame()) throw new OverBudget();
    const id = add(stage, model, usd);
    return (uses) => {
      if (uses === "keep") return;
      db().transaction(() => {
        run("DELETE FROM ai_usage WHERE id=?", id);
        for (const u of uses ?? []) add(stage, u.model, costOf(u.model, u), { input: u.input, output: u.output, cacheRead: u.cacheRead ?? 0, cacheWrite: u.cacheWrite ?? 0 });
      })();
    };
  } };
}

type Info = Game & { sport: string; userId: string | null };
const info = (id: string) => one<Info>("SELECT g.*, t.sport, t.userId FROM games g JOIN teams t ON t.id=g.team_id WHERE g.id=?", id);

export const LIMIT = "Automatic clipping limit reached this month. You can still tag plays by hand.";
export const noSport = (sport: string) => `Finding plays automatically only works for basketball right now. You can still tag ${sport} plays by hand.`;
const aimed = (g: Info) => (g.clip_mode === "player" ? !!g.target_jersey : g.clip_mode === "team" ? !!g.target_color : g.clip_mode === "scout" && !!g.target_color && !!g.opponent_id);

/** Why a game can't be searched right now, or null when it can. */
export function blocked(g: Info, early = false): string | null {
  if (!autoclipOn()) return "Finding plays automatically isn't available yet. You can tag plays by hand.";
  if (!autoclipFor(g.sport)) return noSport(g.sport.toLowerCase());
  if (g.status !== "ready" && !early) return "This game is not ready yet.";
  if (g.ai_status === "running") return "We're already finding plays in this game.";
  const ran = one("SELECT game_id FROM ai_runs WHERE game_id=?", g.id);
  if (ran && g.ai_status !== "failed") return "This game has already been searched. You can add more plays by hand.";
  if (!ran && one<{ n: number }>("SELECT count(*) n FROM ai_runs WHERE userId IS ? AND month=?", g.userId, month())!.n >= perMonth()) return LIMIT;
  if (!aimed(g)) return g.clip_mode === "team" || g.clip_mode === "scout" ? "Pick the team's jersey color first." : "Add the player's jersey number first.";
  return null;
}
export const blockedGame = (id: string) => { const g = info(id); return g ? blocked(g) : "Game not found."; };

/** Starts looking for plays, or says why not. A run that failed carries on from where it stopped. */
export function startClips(gameId: string, early = false): string | null {
  const g = info(gameId), no = g ? blocked(g, early) : "Game not found.";
  if (no) return no;
  db().transaction(() => {
    run("INSERT INTO ai_runs (game_id,userId,month) VALUES (?,?,?) ON CONFLICT(game_id) DO UPDATE SET tries=0, stopped=''", gameId, g!.userId, month());
    run("UPDATE ai_jobs SET status='todo', tries=0 WHERE game_id=? AND status='failed'", gameId);
    run("UPDATE games SET ai_status='running', ai_message='Waiting to start' WHERE id=?", gameId);
  })();
  enqueueAi(() => work(gameId));
  return null;
}

// Uploads being searched while they're converted, and the searches under way.
type Early = { film: Film; done: (file: string | null) => void };
const live = globalThis as unknown as { __tapdEarly?: Map<string, Early>; __tapdWorking?: Map<string, Promise<void>> };
const early = (live.__tapdEarly ??= new Map()), working = (live.__tapdWorking ??= new Map());

/** Starts on an upload that still has to be converted, if FFmpeg can read it as it is. `film` has the size the converted one will be. */
export async function startEarly(gameId: string, film: Film) {
  const g = info(gameId);
  if (!g || !autoclipOn() || !autoclipFor(g.sport) || !aimed(g) || !["idle", "running"].includes(g.ai_status)) return false;
  const dir = path.join(dirs.tmp, `ai-${gameId}-${newId()}`);
  await fsp.mkdir(dir, { recursive: true });
  const ok = await readable(film, dir);
  await fsp.rm(dir, { recursive: true, force: true });
  if (!ok) { console.log(`[autoclip] ${gameId}: this video has to be converted before it can be searched.`); return false; }
  let done!: Early["done"];
  const ready = new Promise<string | null>((r) => { done = r; });
  early.set(gameId, { film: { ...film, early: { file: film.file, ready } }, done });
  // Still marked as running: a restart cut it off, so it carries on.
  if (g.ai_status === "running") enqueueAi(() => work(gameId)); else if (startClips(gameId, true)) { early.delete(gameId); return false; }
  console.log(`[autoclip] ${gameId}: searching while the video is converted.`);
  return true;
}
/** The converted film is there, or null when it never will be. */
export const filmReady = (gameId: string, file: string | null) => early.get(gameId)?.done(file);

/** The video failed, so what was found in it goes too. The next upload may be another film. What the AI cost stays on the books. */
export async function stopEarly(gameId: string) {
  filmReady(gameId, null);
  await working.get(gameId);
  early.delete(gameId);
  forget(gameId);
}
function forget(id: string) {
  if (info(id)?.ai_status === "idle") return;
  db().transaction(() => {
    for (const t of ["ai_jobs", "ai_candidates", "ai_runs"]) run(`DELETE FROM ${t} WHERE game_id=?`, id);
    run("DELETE FROM scout_clips WHERE game_id=? AND source='ai'", id);
    run("UPDATE games SET ai_status='idle', ai_message='' WHERE id=?", id);
  })();
}
/** While the video is still being worked on, its email waits, since nothing can be watched yet. autoStart sends it. */
const converting = (id: string) => !!one("SELECT game_id FROM game_jobs WHERE game_id=?", id);

/** Called when a game's video is ready. True when plays are being found, or already have been. */
export function autoStart(gameId: string) {
  const g = info(gameId);
  early.delete(gameId);
  if (g?.status === "ready" && g.ai_status !== "idle") {
    if (g.ai_status === "done") void playsReady(gameId, one<{ stopped: string }>("SELECT stopped FROM ai_runs WHERE game_id=?", gameId)?.stopped ?? "");
    else if (g.ai_status === "failed") void playsFailed(gameId);
    // Usually still going, and then this does nothing. After a restart, nobody may have picked it up yet.
    else enqueueAi(() => work(gameId));
    return true;
  }
  if (!g || !autoclipOn() || g.status !== "ready" || !aimed(g)) return false;
  const no = startClips(gameId);
  if (no) run("UPDATE games SET ai_message=? WHERE id=?", no, gameId);
  return !no;
}

/** Picks up after a restart, from the last stretch of film that was finished. */
export function resumeClips(most: number) {
  for (const { id, tries, status } of all<{ id: string; tries: number | null; status: string }>("SELECT g.id, g.status, r.tries FROM games g LEFT JOIN ai_runs r ON r.game_id=g.id WHERE g.ai_status='running' ORDER BY r.created_at, r.rowid")) {
    if (status === "failed") { forget(id); continue; }
    if (tries == null || tries >= most || !autoclipOn()) { failed(id, tries == null || tries < most ? "Finding plays was stopped." : "Finding plays kept stopping partway."); continue; }
    run("UPDATE ai_runs SET tries=tries+1 WHERE game_id=?", id);
    // One that's still being converted is picked up from there.
    if (status === "ready") enqueueAi(() => work(id));
  }
}

function failed(id: string, why: string) {
  run("UPDATE games SET ai_status='failed', ai_message=? WHERE id=?", `${why} You can try again, or keep tagging by hand.`, id);
  if (!converting(id)) void playsFailed(id);
}

type Job = { stage: string; idx: number; start: number; end: number; ref: string | null; status: string; tries: number; result: string | null };
type Run = { g: Info; sport: Sport; target: Target; film: Film; dir: string; ask: Asker; players: Player[]; say: (m: string) => void; clock: Clock };
/** Seconds spent per stage as they passed, and cutting, sending and waiting added up over everything that ran side by side. */
type Clock = { stages: Record<string, number>; cut: number; upload: number; wait: number; mb: number; retries: number };
const jobs = (id: string, stage: string) => all<Job>("SELECT * FROM ai_jobs WHERE game_id=? AND stage=? ORDER BY idx", id, stage);
const addJob = (id: string, stage: string, idx: number, start: number, end: number, ref: string | null = null, result: string | null = null) =>
  run("INSERT OR IGNORE INTO ai_jobs (game_id,stage,idx,start,end,ref,result) VALUES (?,?,?,?,?,?,?)", id, stage, idx, start, end, ref, result);

/** Does every unfinished job of a stage, several at a time. False when the spending cap stopped it.
 * One job failing doesn't stop the rest, but a problem that would hit them all does. */
async function each(r: Run, stage: string, progress: (done: number, all: number) => string, fn: (j: Job) => Promise<{ status: "done" | "refused" | "failed"; result?: unknown }>) {
  const list = jobs(r.g.id, stage), todo = list.filter((j) => j.status === "todo"), late: Job[] = [];
  let done = list.length - todo.length, next = 0, stop: unknown = null, short = false;
  const began = Date.now(), over = () => { if (todo.length) r.clock.stages[stage] = (r.clock.stages[stage] ?? 0) + (Date.now() - began) / 1000; };
  const finish = async (j: Job) => {
    for (let go = j.tries; ; go++) {
      try {
        const { status, result } = await fn(j);
        run("UPDATE ai_jobs SET status=?, tries=?, result=coalesce(?,result) WHERE game_id=? AND stage=? AND idx=?", status, go + 1, result === undefined ? null : JSON.stringify(result), r.g.id, stage, j.idx);
        break;
      } catch (e) {
        if (e instanceof OverBudget || e instanceof FilmGone || hopeless(e)) throw e;
        console.error(`[autoclip] ${r.g.id} ${stage} ${j.idx}:`, e instanceof Error ? e.message : e);
        run("UPDATE ai_jobs SET status=?, tries=? WHERE game_id=? AND stage=? AND idx=?", go >= 1 ? "failed" : "todo", go + 1, r.g.id, stage, j.idx);
        if (go >= 1) { if (tooBusy(e)) stop ??= e; break; }
      }
    }
    r.say(progress(++done, list.length));
  };
  if (todo.length) r.say(progress(done, list.length));
  await Promise.all(Array.from({ length: workers() }, async () => {
    while (!stop && !short && next < todo.length) {
      const j = todo[next++];
      try { await finish(j); } catch (e) { if (e instanceof OverBudget) { late.push(j); short = true; } else stop ??= e; }
    }
  }));
  over();
  if (stop) throw stop;
  // Calls set aside more than they end up costing. Now that they've settled, there may be room for a few more.
  for (const j of [...late, ...todo.slice(next)]) try { await finish(j); } catch (e) { if (e instanceof OverBudget) return false; throw e; }
  return true;
}

/** Film nobody managed to look at, as "12:00 to 13:20". Neighbouring requests overlap, so a finished one covers the edge of its neighbour. */
function missed(id: string) {
  const again = new Set(jobs(id, "rescan").filter((j) => j.status === "done").map((j) => j.idx));
  const list = jobs(id, "scan").map((j) => ({ ...j, ok: j.status === "done" || again.has(j.idx) })), out: { start: number; end: number }[] = [];
  list.forEach((j, i) => {
    if (j.ok) return;
    const start = list[i - 1]?.ok ? list[i - 1].end : j.start, end = list[i + 1]?.ok ? list[i + 1].start : j.end, last = out.at(-1);
    if (last && start <= last.end) last.end = end; else if (end > start) out.push({ start, end });
  });
  return out.map((x) => `${clock(x.start)} to ${clock(x.end)}`).join(", ");
}

const stageOf = (id: string) => one<{ stage: string }>("SELECT stage FROM ai_runs WHERE game_id=?", id)!.stage;
const moveTo = (id: string, stage: string) => run("UPDATE ai_runs SET stage=? WHERE game_id=?", stage, id);

function work(gameId: string) {
  const mine = search(gameId).finally(() => working.delete(gameId));
  working.set(gameId, mine);
  return mine;
}
async function search(gameId: string) {
  const g = info(gameId), sport = g && autoclipFor(g.sport), began = Date.now();
  const now = g?.status === "ready" ? null : early.get(gameId);
  if (!g || !sport || g.ai_status !== "running" || (g.status === "ready" ? !g.file : !now)) return;
  const dir = path.join(dirs.tmp, `ai-${gameId}-${newId()}`), players = all<Player>("SELECT * FROM players WHERE team_id=?", g.team_id);
  const clock: Clock = { stages: {}, cut: 0, upload: 0, wait: 0, mb: 0, retries: 0 };
  const r: Run = { g, sport, dir, players, clock, film: { ...(now ? now.film : { file: path.join(dirs.games, g.file!), duration: g.duration, width: g.width, height: g.height }), onCut: (s) => { clock.cut += s; } },
    ask: asker(till(gameId, g.userId), { onCall: (c) => { for (const k of ["upload", "wait", "mb", "retries"] as const) clock[k] += c[k]; } }),
    target: { mode: g.clip_mode as Target["mode"], jersey: g.target_jersey, color: g.target_color.toLowerCase(), roster: g.clip_mode === "scout" ? "" : players.map((p) => p.jersey).filter(Boolean).join(", ") },
    say: (m) => run("UPDATE games SET ai_message=? WHERE id=?", m, gameId) };
  void r.film.early?.ready.then((file) => { if (file) r.film.file = file; else r.film.gone = true; });
  let how = "failed";
  try {
    await fsp.mkdir(dir, { recursive: true });
    if (stageOf(gameId) === "scan") {
      r.say("Finding plays… 0%");
      // Knowing where nothing happens only saves money, so a failure here means looking at every second.
      r.film.times = await pace(r.film).catch((e) => { console.warn("[autoclip] pace:", (e as Error).message); return undefined; });
      clock.stages.pace = (Date.now() - began) / 1000;
    }
    const inBudget = await (g.clip_mode === "scout" ? scoutGame(r) : clipGame(r)), gap = missed(gameId);
    const note = !inBudget ? `Stopped early to stay within this game's limit. ${gap ? `Not searched: ${gap}.` : "Some plays weren't double-checked."}` : gap ? `Part of the game couldn't be searched: ${gap}.` : "";
    const n = one<{ n: number }>(g.clip_mode === "scout" ? "SELECT count(*) n FROM scout_clips WHERE game_id=? AND source='ai' AND hidden=0" : "SELECT count(*) n FROM ai_candidates WHERE game_id=? AND status IN ('checked','unchecked')", gameId)!.n;
    db().transaction(() => {
      run("UPDATE ai_runs SET stage='done', stopped=? WHERE game_id=?", note, gameId);
      run("UPDATE games SET ai_status='done', ai_message=? WHERE id=?", `Found ${n} ${n === 1 ? "play" : "plays"}.${note ? ` ${note}` : ""}`, gameId);
    })();
    how = note ? "done, with film missed or unchecked" : "done";
    if (!converting(gameId)) void playsReady(gameId, note);
  } catch (e) {
    // Whoever was converting the video clears up.
    if (e instanceof FilmGone) return;
    console.error("[autoclip]", e);
    failed(gameId, hopeless(e) ? "Finding plays isn't available right now." : tooBusy(e) ? "The service that finds plays is busy." : "Finding plays stopped partway.");
  } finally {
    run("UPDATE ai_runs SET seconds=seconds+? WHERE game_id=?", (Date.now() - began) / 1000, gameId);
    const s = one<{ seconds: number }>("SELECT seconds FROM ai_runs WHERE game_id=?", gameId);
    console.log(`[autoclip] ${gameId} ${how}: $${gameCost(gameId).toFixed(4)}, ${Math.round(s?.seconds ?? 0)}s for ${Math.round(r.film.duration / 60)} min of film. Account this month: $${g.userId ? accountCost(g.userId).toFixed(2) : "0"}`);
    const n = Math.round;
    console.log(`[autoclip] ${gameId} time: ${Object.entries(clock.stages).map(([k, v]) => `${k} ${n(v)}s`).join(", ")}. Added up over parallel work: cutting ${n(clock.cut)}s, uploading ${n(clock.upload)}s (${n(clock.mb)} MB), waiting for the AI ${n(clock.wait)}s. ${clock.retries} retries.`);
    await fsp.rm(dir, { recursive: true, force: true });
  }
}

/** The quick look at the whole game. Stretches the first model refuses go once to the stronger one. */
async function look<T>(r: Run, see: (model: string, start: number, end: number) => Promise<{ ok: boolean; refused: boolean; found: T[] }>) {
  const { id } = r.g;
  if (!jobs(id, "scan").length) db().transaction(() => chunks(r.film, r.sport, r.g.clip_mode === "scout").forEach((c, i) => addJob(id, "scan", i, c.start, c.end)))();
  const say = (n: number, of: number) => `Finding plays… ${Math.round((n / of) * 100)}%`;
  const go = (model: string) => async (j: Job) => { const s = await see(model, j.start, j.end); return { status: s.refused ? "refused" as const : s.ok ? "done" as const : "failed" as const, result: s.found }; };
  let ok = await each(r, "scan", say, go(SCAN_MODEL));
  for (const j of jobs(id, "scan")) if (j.status === "refused") addJob(id, "rescan", j.idx, j.start, j.end);
  ok = ok && await each(r, "rescan", () => "Finding plays… 99%", go(verifyModel().includes("haiku") ? "claude-sonnet-5-6" : verifyModel()));
  const seen = [...jobs(id, "scan"), ...jobs(id, "rescan")].filter((j) => j.status === "done");
  if (ok && !seen.length) throw new Error("No part of the game could be searched.");
  return { ok, found: seen.flatMap((j) => JSON.parse(j.result ?? "[]") as T[]) };
}

async function clipGame(r: Run) {
  const { id } = r.g, where = { film: r.film, dir: r.dir, sport: r.sport, target: r.target, ask: r.ask }, set = r.sport.highlights;
  let ok = true;
  if (stageOf(id) === "scan") {
    const seen = await look<Find>(r, (model, start, end) => scan({ ...where, model }, start, end));
    ok = seen.ok;
    const finds = mergeFinds(seen.found, set.same).sort((a, b) => rank(b, r.target) - rank(a, r.target)), most = envNumber("AUTOCLIP_MAX_VERIFY", 60);
    db().transaction(() => {
      finds.forEach((f, i) => {
        const cid = newId();
        run("INSERT INTO ai_candidates (id,game_id,t,type,confidence,jersey,note,status,loc_t,loc_x,loc_y,loc_conf) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
          cid, id, f.t, f.type, f.confidence, f.jersey, f.note, i < most ? "found" : "unchecked", f.loc?.t ?? null, f.loc?.x ?? null, f.loc?.y ?? null, f.loc?.conf ?? 0);
        if (i < most) addJob(id, "check", i, f.t, f.t, cid);
      });
      moveTo(id, "check");
    })();
  }
  const row = (j: Job) => one<Candidate>("SELECT * FROM ai_candidates WHERE id=?", j.ref)!;
  const locOf = (c: Candidate): Loc | null => (c.loc_t == null ? null : { t: c.loc_t, x: c.loc_x!, y: c.loc_y!, conf: c.loc_conf });
  if (stageOf(id) === "check") {
    ok = await each(r, "check", (n, of) => `Checking plays… ${n} of ${of}`, async (j) => {
      const c = row(j), v = await check({ ...where, model: verifyModel() }, { ...c, loc: locOf(c) });
      if (!v) return { status: "failed" };
      // For a whole team, a play by the other side is simply wrong. For one player, someone else's play is kept, further down.
      const status = v.keep && !(r.target.mode === "team" && v.mine === "no") ? "checked" : "rejected";
      run("UPDATE ai_candidates SET status=?, t=?, type=?, confidence=?, mine=?, jersey=?, note=?, loc_t=?, loc_x=?, loc_y=?, loc_conf=? WHERE id=?",
        status, v.t, v.type, v.confidence, v.mine, v.jersey || c.jersey, v.note, v.loc?.t ?? null, v.loc?.x ?? null, v.loc?.y ?? null, v.loc?.conf ?? 0, c.id);
      return { status: "done" };
    }) && ok;
    db().transaction(() => {
      run("UPDATE ai_candidates SET status='unchecked' WHERE game_id=? AND status='found'", id);
      // The closer look can show that two finds were the same play.
      const checked = all<Candidate>("SELECT * FROM ai_candidates WHERE game_id=? AND status='checked' ORDER BY confidence DESC", id), kept: Candidate[] = [];
      for (const c of checked) if (kept.some((k) => k.type === c.type && Math.abs(k.t - c.t) <= set.same)) run("UPDATE ai_candidates SET status='rejected' WHERE id=?", c.id); else kept.push(c);
      if (visionOn()) kept.filter((c) => c.loc_t != null && c.mine !== "no").forEach((c, i) => addJob(id, "track", i, c.t, c.t, c.id));
      moveTo(id, "track");
    })();
  }
  if (stageOf(id) === "track") {
    ok = await track(r, async (j, seen) => {
      const c = row(j);
      if (seen.jersey && c.mine === "unsure" && r.target.mode === "player") c.mine = seen.jersey === r.target.jersey ? "yes" : "no";
      const at = seen.at(c.t - set.spotLead) ?? locOf(c);
      run("UPDATE ai_candidates SET jersey=?, mine=?, loc_t=?, loc_x=?, loc_y=?, loc_conf=? WHERE id=?", seen.jersey || c.jersey, c.mine, at?.t ?? null, at?.x ?? null, at?.y ?? null, at?.conf ?? 0, c.id);
    }, (j) => { const c = row(j); return { t: c.t, loc: locOf(c) }; }) && ok;
    settle(r);
  }
  return ok;
}

/** Fills in the review screen's starting point: whose play each one is, what is kept, and which spotlights are sure enough to use. */
function settle(r: Run) {
  const spotlight = envNumber("AUTOCLIP_SPOTLIGHT", 0.8), by = (n: string) => (n && r.players.find((p) => p.jersey === n)?.id) || null;
  db().transaction(() => {
    for (const c of all<Candidate>("SELECT * FROM ai_candidates WHERE game_id=? AND status IN ('checked','unchecked')", r.g.id)) {
      const who = r.target.mode === "player" && c.mine === "yes" ? by(r.target.jersey) : by(c.jersey);
      const keep = c.status === "checked" && c.mine === "yes" && c.confidence >= UNSURE && !!who;
      const spot = c.status === "checked" && c.loc_t != null && c.loc_conf >= spotlight && c.loc_t <= c.t && c.loc_t >= c.t - playType(c.type).pre + 0.5;
      run("UPDATE ai_candidates SET player_id=?, review=?, spot_by=? WHERE id=?", who, keep ? "keep" : "", spot ? "auto" : "", c.id);
    }
    moveTo(r.g.id, "settled");
  })();
}

type Seen = { jersey: string; at: (t: number) => Loc | null };
/** Follows players with the optional tracking service. If it keeps failing, the rest are skipped and nothing is lost. */
async function track(r: Run, take: (j: Job, s: Seen) => Promise<void>, from: (j: Job) => { t: number; loc: Loc | null }) {
  let down = 0;
  return each(r, "track", (n, of) => `Following players… ${n} of ${of}`, async (j) => {
    const { t, loc } = from(j);
    if (!visionOn() || !loc || down >= 2) return { status: "done" };
    try {
      const f = await follow(r.film, r.dir, t, loc, r.g.clip_mode === "player" ? r.target.jersey : "", r.target.color);
      down = 0;
      // Without a player it's sure of, what it saw could be anyone.
      if (f.track == null || f.confidence < 0.4) return { status: "done" };
      const jersey = f.pics.length ? await readJersey(r.ask, SCAN_MODEL, f.pics, r.target.color) : "";
      await take(j, { jersey, at: (when) => {
        const near = f.path.reduce<(typeof f.path)[number] | null>((a, b) => (!a || Math.abs(b.t - when) < Math.abs(a.t - when) ? b : a), null);
        return near && Math.abs(near.t - when) < 1 ? { ...near, conf: f.confidence } : null;
      } });
    } catch (e) {
      if (e instanceof OverBudget || e instanceof FilmGone || hopeless(e)) throw e;
      down++;
      console.warn("[vision]", (e as Error).message);
    }
    return { status: "done" };
  });
}

type Row = Omit<Event, "labels" | "loc"> & { id: string; labels: string };
async function scoutGame(r: Run) {
  const { id, opponent_id } = r.g, where = { film: r.film, dir: r.dir, sport: r.sport, target: r.target, ask: r.ask };
  // Anything the coach has already changed is theirs, so later checks leave it alone.
  const rows = () => all<Row>("SELECT * FROM scout_clips WHERE game_id=? AND source='ai' AND hidden=0 AND edited=0", id).map((c) => ({ ...c, labels: JSON.parse(c.labels) as ScoutLabel[] }));
  let ok = true;
  if (stageOf(id) === "scan") {
    const seen = await look<Event>(r, (model, start, end) => scout({ ...where, model }, start, end));
    ok = seen.ok;
    db().transaction(() => {
      let n = 0;
      for (const e of mergeEvents(seen.found, r.sport.scouting.same)) {
        const cid = newId();
        run("INSERT INTO scout_clips (id,opponent_id,game_id,t,start,end,labels,shot,turnover,result,jersey,confidence,note,unsure,points) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          cid, opponent_id, id, e.t, e.start, e.end, JSON.stringify(e.labels), e.shot, e.turnover, e.result, e.jersey, e.confidence, e.note, e.confidence < UNSURE ? 1 : 0, e.points ?? "");
        if (visionOn() && e.loc && e.labels.includes("scoring") && !e.jersey) addJob(id, "track", n++, e.t, e.t, cid, JSON.stringify(e.loc));
      }
      moveTo(id, "track");
    })();
  }
  if (stageOf(id) === "track") {
    ok = await track(r, async (j, seen) => { if (seen.jersey) run("UPDATE scout_clips SET jersey=? WHERE id=? AND edited=0", seen.jersey, j.ref); }, (j) => ({ t: j.start, loc: JSON.parse(j.result ?? "null") as Loc | null })) && ok;
    db().transaction(() => {
      toCheck(rows()).slice(0, envNumber("SCOUT_MAX_VERIFY", 60)).forEach((c, i) => addJob(id, "check", i, c.t, c.t, c.id));
      moveTo(id, "check");
    })();
  }
  if (stageOf(id) === "check") ok = await each(r, "check", (n, of) => `Checking clips… ${n} of ${of}`, async (j) => {
    const c = rows().find((x) => x.id === j.ref);
    if (!c) return { status: "done" };
    const v = await recheck({ ...where, model: verifyModel() }, SCAN_MODEL, c);
    if (!v) return { status: "failed" };
    if (!v.real) {
      // A clip the coach has put in an album stays, marked to check.
      if (one("SELECT clip_id FROM album_clips WHERE clip_id=?", c.id)) run("UPDATE scout_clips SET unsure=1 WHERE id=?", c.id); else run("DELETE FROM scout_clips WHERE id=? AND edited=0", c.id);
      return { status: "done" };
    }
    // The clip moves with its key moment, keeping the setup it had.
    const by = v.t - c.t, start = Math.max(0, c.start + by), end = Math.min(r.film.duration, c.end + by);
    run("UPDATE scout_clips SET t=?, start=?, end=?, labels=?, shot=?, turnover=?, result=?, jersey=?, confidence=?, note=?, unsure=? WHERE id=? AND edited=0",
      v.t, start, end, JSON.stringify(v.labels), v.shot, v.turnover, v.result, v.jersey, v.confidence, v.note, v.confidence < UNSURE ? 1 : 0, c.id);
    return { status: "done" };
  }) && ok;
  return ok;
}
