import "server-only";
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { costOf } from "./cost";
import { db, all, one, run } from "./db";
import { envNumber } from "./env";
import { askTokens, body, hopeless, readAnswer, tokens, type Ask, type Asker, type Use } from "./model";

// Sends a game's requests through Anthropic's Message Batches, at half the price. Most batches are answered within an hour, but it can take a day.
// Every request is a row in ai_asks, so a restart picks the answers up where they were. Whatever isn't back in time is asked the normal way.

/** The batch had no answer to this. Asked again, it goes the normal way. */
export class Lost extends Error { constructor() { super("The batch had no answer to this request."); } }
export type Purse = { take: (stage: string, model: string, usd: number) => string; settle: (id: string, stage: string, uses: Use[] | null, share?: number) => void };

const HALF = 0.5, FULL = 48e6, ROOM = 120e6;
/** Hours a game may wait for batches before the rest is asked the normal way. */
const patience = (hours?: number) => (hours ?? envNumber("AUTOCLIP_NIGHT_HOURS", 8)) * 36e5;
const every = () => Math.max(0.2, envNumber("AUTOCLIP_NIGHT_POLL", 60)) * 1000;
const sleep = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms).unref(); });
const gone = (e: unknown) => e instanceof Anthropic.NotFoundError;

type Row = { batch_id: string; usage_id: string; stage: string; model: string; state: "sent" | "done" | "lost"; answer: string | null };
type Item = { key: string; stage: string; ask: Ask; usage: string; bytes: number };
type Wait = { ok: () => void; no: (e: unknown) => void };
const openBatches = (gameId: string) => all<{ id: string }>("SELECT id FROM ai_batches WHERE game_id=? AND ended=0", gameId).map((b) => b.id);

/** The pictures aren't left with Anthropic once they've been looked at. */
async function bury(client: Anthropic, id: string) {
  try { await client.messages.batches.delete(id); } catch (e) { if (!gone(e)) { console.warn("[autoclip] a batch couldn't be deleted yet:", (e as Error).message); return; } }
  run("DELETE FROM ai_batches WHERE id=?", id);
}
/** Stops batches nobody is waiting for any more, and deletes them once they've stopped. */
async function abandon(client: Anthropic, ids: string[]) {
  await Promise.all(ids.map(async (id) => {
    await client.messages.batches.cancel(id).catch(() => {});
    for (let i = 0; i < 30; i++) {
      try { if ((await client.messages.batches.retrieve(id)).processing_status === "ended") return await bury(client, id); } catch (e) { if (gone(e)) return void run("DELETE FROM ai_batches WHERE id=?", id); }
      await sleep(every());
    }
  }));
}
/** Clears up after a restart: batches of games that were deleted or have finished, and answered ones that weren't deleted. */
export function sweepBatches() {
  const left = all<{ id: string }>("SELECT b.id FROM ai_batches b LEFT JOIN games g ON g.id=b.game_id WHERE b.ended=1 OR g.id IS NULL OR g.ai_status NOT IN ('running','failed')");
  if (left.length) void abandon(new Anthropic(), left.map((b) => b.id)).catch((e) => console.warn("[autoclip]", (e as Error).message));
}

export function overnight(gameId: string, purse: Purse, live: Asker, client = new Anthropic({ maxRetries: 4, timeout: 30 * 60_000 }), hours?: number) {
  const waiting = new Map<string, Wait[]>(), started = one<{ at: string | null }>("SELECT min(created_at) at FROM ai_batches WHERE game_id=?", gameId)?.at;
  const until = (started ? Date.parse(`${started.replace(" ", "T")}Z`) : Date.now()) + patience(hours);
  let queue: Item[] = [], unsent = 0, sending: Promise<void> = Promise.resolve(), timer: NodeJS.Timeout | undefined, stopped: unknown = null, looking = false, closed = false, room: (() => void)[] = [];
  const tell = (key: string) => { for (const w of waiting.get(key) ?? []) w.ok(); waiting.delete(key); };
  const lose = (key: string, usage: string, stage: string) => { purse.settle(usage, stage, null); run("UPDATE ai_asks SET state='lost' WHERE game_id=? AND key=?", gameId, key); };

  function stop(why: unknown) {
    if (stopped || closed) return;
    stopped = why; clearTimeout(timer);
    for (const q of queue) purse.settle(q.usage, q.stage, null);
    queue = []; unsent = 0; room.forEach((go) => go()); room = [];
    for (const list of waiting.values()) for (const w of list) w.no(why);
    waiting.clear();
    void abandon(client, openBatches(gameId)).catch(() => {});
  }
  /** Sends what has gathered as one batch. */
  function flush() {
    clearTimeout(timer);
    const items = queue;
    queue = [];
    if (!items.length) return;
    sending = sending.then(async () => {
      for (let tries = 0; !stopped; tries++) {
        try {
          const b = await client.messages.batches.create({ requests: items.map((q) => ({ custom_id: q.key, params: body(q.ask) })) });
          db().transaction(() => {
            run("INSERT INTO ai_batches (id,game_id) VALUES (?,?)", b.id, gameId);
            for (const q of items) run("INSERT OR REPLACE INTO ai_asks (game_id,key,batch_id,usage_id,stage,model,state) VALUES (?,?,?,?,?,?,'sent')", gameId, q.key, b.id, q.usage, q.stage, q.ask.model);
          })();
          console.log(`[autoclip] ${gameId}: ${items.length} requests sent for overnight answers.`);
          void watch();
          break;
        } catch (e) {
          if (hopeless(e)) { stop(e); break; }
          const wrong = e instanceof Anthropic.APIError && [400, 413, 422].includes(e.status ?? 0);
          if (!wrong && Date.now() < until) { console.warn("[autoclip] sending a batch:", (e as Error).message); await sleep(Math.min(60_000, every() * 2 ** Math.min(tries, 6))); continue; }
          // Nothing was sent, so it's asked the normal way instead.
          for (const q of items) { purse.settle(q.usage, q.stage, null); run("INSERT OR REPLACE INTO ai_asks (game_id,key,batch_id,usage_id,stage,model,state) VALUES (?,?,'',?,?,?,'lost')", gameId, q.key, q.usage, q.stage, q.ask.model); tell(q.key); }
          break;
        }
      }
      // The pictures have gone, and a whole game of them wouldn't fit in memory.
      for (const q of items) { unsent -= q.bytes; for (const p of q.ask.pics) p.data = ""; }
      unsent = Math.max(0, unsent); room.forEach((go) => go()); room = [];
    }).catch(stop);
  }
  async function collect(id: string) {
    for await (const { custom_id: key, result } of await client.messages.batches.results(id)) {
      const a = one<Row>("SELECT * FROM ai_asks WHERE game_id=? AND key=? AND batch_id=? AND state='sent'", gameId, key, id);
      if (!a) continue;
      if (result.type !== "succeeded") { lose(key, a.usage_id, a.stage); continue; }
      const said = readAnswer(result.message);
      db().transaction(() => {
        purse.settle(a.usage_id, a.stage, [{ model: result.message.model || a.model, ...tokens(result.message.usage) }], HALF);
        // A half answer is asked for again the normal way, and so is one the stronger model refused, since there a second model can step in.
        const ok = said && !(said.refused && !a.model.includes("haiku"));
        run("UPDATE ai_asks SET state=?, answer=? WHERE game_id=? AND key=?", ok ? "done" : "lost", ok ? JSON.stringify(said) : null, gameId, key);
      })();
    }
    finish(id);
    await bury(client, id);
  }
  function finish(id: string) {
    for (const a of all<Row & { key: string }>("SELECT * FROM ai_asks WHERE game_id=? AND batch_id=? AND state='sent'", gameId, id)) lose(a.key, a.usage_id, a.stage);
    run("UPDATE ai_batches SET ended=1 WHERE id=?", id);
    for (const { key } of all<{ key: string }>("SELECT key FROM ai_asks WHERE game_id=? AND batch_id=?", gameId, id)) tell(key);
  }
  /** Asks now and then whether batches are done. */
  async function watch() {
    if (looking) return;
    looking = true;
    try {
      while (!stopped && !closed) {
        const ids = openBatches(gameId);
        if (!ids.length) break;
        if (one<{ s: string }>("SELECT ai_status s FROM games WHERE id=?", gameId)?.s !== "running") { stop(new Error("The game is gone.")); break; }
        for (const id of ids) try {
          const b = await client.messages.batches.retrieve(id);
          if (b.processing_status === "ended") await collect(id);
          else if (b.processing_status === "in_progress" && Date.now() > until) await client.messages.batches.cancel(id);
        } catch (e) {
          if (gone(e)) finish(id); else if (hopeless(e)) { stop(e); return; } else console.warn("[autoclip] checking a batch:", (e as Error).message);
        }
        if (openBatches(gameId).length) await sleep(every());
      }
    } finally { looking = false; }
    // One may have been sent just as the last one ended.
    if (!stopped && !closed && openBatches(gameId).length) void watch();
  }

  const ask: Asker = async <T>(stage: string, a: Ask) => {
    if (stopped) throw stopped;
    const key = createHash("sha1").update(JSON.stringify([stage, a.model, a.effort, a.prompt, a.pics.map((p) => [p.label, p.w, p.h])])).digest("hex");
    const row = () => one<Row>("SELECT * FROM ai_asks WHERE game_id=? AND key=?", gameId, key), had = row();
    if (had?.state === "done") return JSON.parse(had.answer!) as { data: T | null; refused: boolean };
    if (had?.state === "lost" || (!had && Date.now() > until)) return live<T>(stage, a);
    const back = new Promise<void>((ok, no) => { waiting.set(key, [...(waiting.get(key) ?? []), { ok, no }]); });
    if (had) void watch();
    else if (waiting.get(key)!.length === 1) {
      let usage: string;
      try { usage = purse.take(stage, a.model, costOf(a.model, { input: askTokens(a), output: a.max }) * HALF); } catch (e) { waiting.delete(key); throw e; }
      const bytes = a.pics.reduce((n, p) => n + p.data.length, 2000);
      queue.push({ key, stage, ask: a, usage, bytes }); unsent += bytes;
      clearTimeout(timer);
      if (queue.reduce((n, q) => n + q.bytes, 0) >= FULL) flush(); else timer = setTimeout(flush, Math.min(15_000, every()));
    }
    await back;
    const now = row();
    if (now?.state !== "done") throw new Lost();
    return JSON.parse(now.answer!) as { data: T | null; refused: boolean };
  };
  return { ask, stop,
    /** Holds back cutting while a lot is waiting to be sent, so pictures don't pile up in memory. */
    room: async () => { while (!stopped && unsent > ROOM) await new Promise<void>((ok) => room.push(ok)); },
    close: () => { closed = true; clearTimeout(timer); } };
}
