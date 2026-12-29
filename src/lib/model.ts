import Anthropic from "@anthropic-ai/sdk";
import { costOf, imageTokens, textTokens, type Tokens } from "./cost";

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
const tokens = (u: Counts): Tokens => ({ input: u.input_tokens, output: u.output_tokens, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 });

export function asker(till: Till, client = new Anthropic({ maxRetries: 2, timeout: 5 * 60_000 })): Asker {
  return async <T>(stage: string, a: Ask) => {
    const input = askTokens(a);
    // An answer that breaks off is asked for once more. A refusal never is.
    for (let go = 0; go < 2; go++) {
      const settle = till.hold(stage, a.model, worstCost(a.model, input, a.max));
      let res: Anthropic.Beta.BetaMessage;
      try {
        res = await client.beta.messages.create({
          model: a.model, max_tokens: a.max, output_config: { effort: a.effort, format: { type: "json_schema", schema: a.schema } },
          ...(fallsBack(a.model) && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
          messages: [{ role: "user", content: [
            ...a.pics.flatMap((p) => [{ type: "text" as const, text: p.label }, { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: p.data } }]),
            { type: "text" as const, text: a.prompt },
          ] }],
        });
      } catch (e) {
        // A call that timed out may still be billed, so its money stays set aside.
        settle(e instanceof Anthropic.APIConnectionTimeoutError ? "keep" : null);
        throw e;
      }
      // With a fallback, each model that ran is listed and billed at its own price.
      const ran = (res.usage.iterations ?? []).filter((i) => i.type === "message" || i.type === "fallback_message") as (Counts & { model?: string | null })[];
      settle(ran.length ? ran.map((i) => ({ model: i.model || res.model, ...tokens(i) })) : [{ model: res.model || a.model, ...tokens(res.usage) }]);
      if (res.stop_reason === "refusal") return { data: null, refused: true };
      if (res.stop_reason !== "end_turn") continue;
      try { return { data: JSON.parse(res.content.map((b) => (b.type === "text" ? b.text : "")).join("")) as T, refused: false }; } catch { /* ask again */ }
    }
    return { data: null, refused: false };
  };
}

/** Problems that would stop every other call too: a bad key, or a model name that doesn't exist. */
export const hopeless = (e: unknown) => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError;
export const tooBusy = (e: unknown) => e instanceof Anthropic.RateLimitError;
