// What a call to a Claude model costs. Plain arithmetic, so the tests and the evaluation script can use it too.

/** Tokens as the API reports them. `input` leaves out anything read from or written to the prompt cache. */
export type Tokens = { input: number; output: number; cacheRead?: number; cacheWrite?: number };

/** Dollars per million tokens, from Anthropic's price list on Dec 29, 2026. Haiku 5.5 costs five times more once a prompt passes 100,000 tokens. */
const PRICES: Record<string, { in: number; out: number; read: number; write: number; long?: { over: number; times: number }; from2027?: number }> = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5, read: 0.01, write: 0.125, long: { over: 100_000, times: 5 } },
  "claude-sonnet-5-6": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-sonnet-5-5": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-sonnet-5": { in: 2, out: 10, read: 0.2, write: 2.5 },
  "claude-opus-5-6": { in: 4, out: 20, read: 0.2, write: 5 },
  "claude-opus-5-5": { in: 4, out: 20, read: 0.2, write: 5 },
  "claude-opus-4-8": { in: 5, out: 25, read: 0.5, write: 6.25 },
  // Google's price list on Dec 30, 2026. Two of them double when 2027 starts.
  "gemini-3.8-flash": { in: 0.75, out: 3.75, read: 0.075, write: 0.75, from2027: 2 },
  "gemini-3.6-flash": { in: 0.75, out: 3.75, read: 0.075, write: 0.75, from2027: 2 },
  "gemini-3.5-flash-lite": { in: 0.3, out: 2.5, read: 0.03, write: 0.3 },
};
/** A model we have no price for is charged at the highest one here, so a cap never lets too much through. */
const DEAREST = PRICES["claude-opus-4-8"];

export function costOf(model: string, t: Tokens, now = new Date()) {
  const p = PRICES[model] ?? PRICES[model.replace(/-\d{8}$/, "")] ?? DEAREST, read = t.cacheRead ?? 0, write = t.cacheWrite ?? 0;
  const times = (p.long && t.input + read + write > p.long.over ? p.long.times : 1) * (p.from2027 && now.getUTCFullYear() >= 2027 ? p.from2027 : 1);
  return (t.input * p.in + t.output * p.out + read * p.read + write * p.write) * times / 1e6;
}

/** Each 28 by 28 pixel patch of a picture is one token. */
export const imageTokens = (w: number, h: number) => Math.ceil(w / 28) * Math.ceil(h / 28);
/** On the high side on purpose: English runs at about four letters a token. */
export const textTokens = (s: string) => Math.ceil(s.length / 2.5) + 4;
