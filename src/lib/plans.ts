// Shared by the server and the browser, so prices are only written down once.
export type Plan = "free" | "first_game" | "athlete" | "team" | "program";
export type PaidPlan = Exclude<Plan, "free">;
export type Interval = "month" | "year";
export type Role = "player" | "coach";

/** Prices in cents. */
export const PLANS: Record<PaidPlan, { name: string; role: Role; once?: number; month?: number; year?: number }> = {
  first_game: { name: "First-Game Pass", role: "player", once: 900 },
  athlete: { name: "Athlete All-Season", role: "player", month: 1900, year: 11900 },
  team: { name: "Single Team / AAU", role: "coach", month: 3900, year: 34900 },
  program: { name: "Full Program / High School", role: "coach", month: 6900, year: 69900 },
};
export const PROMO_CENTS = 700;
export const isPlan = (v: unknown): v is PaidPlan => typeof v === "string" && Object.hasOwn(PLANS, v);
export const planName = (p: Plan) => (p === "free" ? "Free" : PLANS[p].name);
export const priceLine = (p: PaidPlan, every: Interval) => PLANS[p].once ? `$${PLANS[p].once! / 100} one time` : `$${PLANS[p][every]! / 100}/${every === "year" ? "yr" : "mo"}`;

/** A renewal can reach us a little late, so a plan keeps working for three days past its date. */
export const unlimited = (u: { plan: Plan; planExpiresAt: string | null } | null | undefined) =>
  !!u && u.plan !== "free" && u.plan !== "first_game" && (!u.planExpiresAt || Date.parse(u.planExpiresAt) > Date.now() - 3 * 864e5);

/** Only ever a page of this app, so a sign-in link can't send someone to another site. */
export function safeNext(v: unknown, or = "/dashboard") {
  if (typeof v !== "string" || !/^\/(?![/\\])/.test(v) || /[\u0000-\u001f\\]/.test(v)) return or;
  try { const u = new URL(v, "http://a.invalid"); return u.host === "a.invalid" ? u.pathname + u.search + u.hash : or; } catch { return or; }
}

export type Wanted = { plan?: PaidPlan; interval?: Interval; code?: string; next?: string; role?: Role };
/** A sign-up or sign-in address that remembers the plan and page someone came for. */
export function authUrl(to: "signup" | "login", w: Wanted = {}) {
  const q = new URLSearchParams(Object.entries(w).filter(([, v]) => v) as [string, string][]);
  return `/${to}${q.size ? `?${q}` : ""}`;
}
