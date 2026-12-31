// Remembers which ad or link brought someone, from landing page to new account. Kept only in the browser tab until they sign up.
const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const, KEPT = "tapd-utm";
export type Utm = Partial<Record<(typeof KEYS)[number], string>>;

/** The tracking parts of an address, or of anything else shaped like one. The rest is dropped. */
export function utmOf(q: unknown): Utm {
  const from = (q && typeof q === "object" ? q : {}) as Record<string, unknown>;
  return Object.fromEntries(KEYS.flatMap((k) => { const v = from[k]; return typeof v === "string" && v.trim() ? [[k, v.trim().slice(0, 150)]] : []; }));
}
/** As saved in the database: JSON, or empty for none. */
export const utmText = (q: unknown) => { const u = utmOf(q); return Object.keys(u).length ? JSON.stringify(u) : ""; };
/** An address with the tracking parts added. */
export function withUtm(url: string, u: Utm) {
  const q = new URLSearchParams(u as Record<string, string>);
  return q.size ? `${url}${url.includes("?") ? "&" : "?"}${q}` : url;
}

export function keepUtm() {
  const u = utmText(Object.fromEntries(new URLSearchParams(location.search)));
  // Storage can be blocked, which only means the visit isn't tracked.
  if (u) try { sessionStorage.setItem(KEPT, u); } catch { /* not tracked */ }
}
export function keptUtm(): Utm { try { const now = utmOf(Object.fromEntries(new URLSearchParams(location.search))); if (Object.keys(now).length) return now; return utmOf(JSON.parse(sessionStorage.getItem(KEPT) ?? "{}")); } catch { return {}; } }
