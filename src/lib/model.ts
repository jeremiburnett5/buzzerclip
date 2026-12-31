import Anthropic from "@anthropic-ai/sdk";
import { carrier } from "./carrier";
import { costOf, imageTokens, textTokens, type Tokens } from "./cost";
import { atOnce, pool } from "./pool";

// Every call that looks for plays goes through `asker`, so the tests and the evaluation script can swap the model or the budget.

export type Pic = { label: string; data: string; w: number; h: number };
export type Ask = { model: string; pics: Pic[]; prompt: string; schema: Record<string, unknown>; max: number; effort: "low" | "medium" };
export type Use = Tokens & { model: string };
/** `data` is empty when the model refused, or when its answer couldn't be read twice in a row. */
export type Answer<T> = { data: T | null; refused: boolean };
export type Asker = <T>(stage: string, ask: Ask) => Promise<Answer<T>>;
/** Sets money aside before a call, then takes what it really cost. `null` means the call cost nothing, "keep" that nobody knows. */
export type Till = { hold: (stage: string, model: string, usd: number) => (uses: Use[] | null | "keep") => void };
export class OverBudget extends Error { constructor() { super("The spending limit for this game was reached."); } }

/** Haiku has no server-side fallback, so a request that asks for one fails. */
const fallsBack = (model: string) => !model.includes("haiku");
export const picTokens = (w: number, h: number) => imageTokens(w, h) + 12;
export const askTokens = (a: Pick<Ask, "pics" | "prompt" | "schema">) =>
  a.pics.reduce((n, p) => n + picTokens(p.w, p.h), 0) + textTokens(a.prompt) + textTokens(JSON.stringify(a.schema)) + 500;
/** The most a call could cost: a full-length answer, given twice where a second model may step in. */
export function worstCost(model: string, input: number, max: number) {
  const once = costOf(model, { input, output: max });
  return fallsBack(model) ? once + costOf(model.includes("opus") ? "claude-opus-4-8" : model, { input, output: max }) : once;
}

type Counts = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
export const tokens = (u: Counts): Tokens => ({ input: u.input_tokens, output: u.output_tokens, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 });

/** What is sent for one request, the same whether it goes alone or in a batch. */
export const body = (a: Ask) => ({
  model: a.model, max_tokens: a.max, output_config: { effort: a.effort, format: { type: "json_schema" as const, schema: a.schema } },
  messages: [{ role: "user" as const, content: [
    ...a.pics.flatMap((p) => [{ type: "text" as const, text: p.label }, { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: p.data } }]),
    { type: "text" as const, text: a.prompt },
  ] }],
});
/** The answer in a reply. Null when it broke off or can't be read, so it's worth asking again. */
export function readAnswer<T>(res: { stop_reason: string | null; content: { type: string; text?: string }[] }): Answer<T> | null {
  if (res.stop_reason === "refusal") return { data: null, refused: true };
  if (res.stop_reason !== "end_turn") return null;
  try { return { data: JSON.parse(res.content.map((b) => (b.type === "text" ? b.text : "")).join("")) as T, refused: false }; } catch { return null; }
}

/** How one request spent its time, in seconds. `queued` is everything else: its turn, the spending limit and any backing off. */
export type Call = { stage: string; model: string; pictures: number; mb: number; upload: number; wait: number; queued: number; retries: number };

const PATIENCE = 10 * 60_000, sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
/** The account's monthly cap. It looks like a rate limit, but waiting doesn't help. */
const broke = (e: unknown) => e instanceof Anthropic.APIError && (e.error as { error?: { details?: { error_code?: string } } } | undefined)?.error?.details?.error_code === "enforced_spend_limit_reached";
export const tooBusy = (e: unknown) => e instanceof Anthropic.APIError && (e.status === 429 || e.status === 529) && !broke(e);
const timedOut = (e: unknown) => e instanceof Anthropic.APIConnectionTimeoutError;
const passing = (e: unknown) => !broke(e) && (e instanceof Anthropic.APIConnectionError || (e instanceof Anthropic.APIError && (e.status === 408 || e.status === 409 || e.status === 429 || (e.status ?? 0) >= 500) && e.headers?.get("x-should-retry") !== "false"));
/** How long to wait before asking again: what the service said, or longer each time. */
function pause(e: unknown, tries: number) {
  const said = e instanceof Anthropic.APIError ? Number(e.headers?.get("retry-after") || NaN) * 1000 : NaN;
  return said > 0 ? said : Math.min(60_000, 1000 * 2 ** tries) * (0.75 + Math.random() / 2);
}

/** Sends requests for one game, a few at a time. Being told to slow down holds back all of them, then the pace builds up again. */
export function asker(till: Till, { client = new Anthropic({ maxRetries: 0, timeout: 30 * 60_000 }), most = atOnce(), onCall }: { client?: Anthropic; most?: number; onCall?: (c: Call) => void } = {}): Asker {
  let limit = most, changed = 0, quiet = 0, out = 0, settled: (() => void)[] = [];
  const line = pool(() => limit);
  const slower = (ms: number) => {
    quiet = Math.max(quiet, Date.now() + ms);
    // Several answers to one burst count once.
    if (Date.now() - changed > 5000) { limit = Math.max(1, Math.floor(limit / 2)); changed = Date.now(); }
  };
  const faster = () => { if (limit < most && Date.now() - changed > 15_000) { limit++; changed = Date.now(); line.next(); } };
  /** Each call sets aside the most it could cost. When that doesn't fit, the ones on their way usually give some back. */
  const hold = async (stage: string, model: string, usd: number) => {
    for (;;) {
      try {
        const settle = till.hold(stage, model, usd);
        out++;
        return (uses: Parameters<typeof settle>[0]) => { out--; settle(uses); const w = settled; settled = []; w.forEach((go) => go()); };
      } catch (e) {
        if (!(e instanceof OverBudget) || !out) throw e;
        await new Promise<void>((ok) => settled.push(ok));
      }
    }
  };
  const send = async (stage: string, a: Ask, usd: number, call: Call) => {
    const once = () => line.run(async () => {
      for (let left; (left = quiet - Date.now()) > 0; ) await sleep(left + Math.random() * 500);
      const settle = await hold(stage, a.model, usd);
      let res: Anthropic.Beta.BetaMessage;
      try {
        res = await client.withOptions({ maxRetries: 0, fetch: carrier((t) => { call.upload += t.upload; call.wait += t.wait; call.mb += t.bytes / 1e6; }) }).beta.messages.create({
          ...body(a), ...(fallsBack(a.model) && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
        });
      } catch (e) {
        // A call that timed out may still be billed, so its money stays set aside.
        settle(timedOut(e) ? "keep" : null);
        throw e;
      }
      // With a fallback, each model that ran is listed and billed at its own price.
      const ran = (res.usage.iterations ?? []).filter((i) => i.type === "message" || i.type === "fallback_message") as (Counts & { model?: string | null })[];
      settle(ran.length ? ran.map((i) => ({ model: i.model || res.model, ...tokens(i) })) : [{ model: res.model || a.model, ...tokens(res.usage) }]);
      faster();
      return res;
    });
    for (let tries = 0, late = 0, first = 0; ; tries++) {
      try { return await once(); } catch (e) {
        first ||= Date.now();
        const ms = pause(e, tries);
        // One more go after a timeout, since each may be billed.
        if (!passing(e) || (timedOut(e) && ++late > 1) || Date.now() + ms - first > PATIENCE) throw e;
        call.retries++;
        if (tooBusy(e)) slower(ms); else await sleep(ms);
      }
    }
  };
  return async <T>(stage: string, a: Ask) => {
    const usd = worstCost(a.model, askTokens(a), a.max), began = performance.now(), call: Call = { stage, model: a.model, pictures: a.pics.length, mb: 0, upload: 0, wait: 0, queued: 0, retries: 0 };
    try {
      // An answer that breaks off is asked for once more. A refusal never is.
      for (let go = 0; go < 2; go++) {
        const said = readAnswer<T>(await send(stage, a, usd, call));
        if (said) return said;
      }
      return { data: null, refused: false };
    } finally {
      call.queued = Math.max(0, (performance.now() - began) / 1000 - call.upload - call.wait);
      onCall?.(call);
    }
  };
}

/** Problems that would stop every other call too: a bad key, a model name that doesn't exist, or an account at its monthly cap. */
export const hopeless = (e: unknown) => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError || broke(e);
