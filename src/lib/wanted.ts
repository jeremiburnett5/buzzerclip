import "server-only";
import { isPlan, safeNext, type Wanted } from "./plans";
import { findCode } from "./promo";

/** Reads the plan, role, code and page from a sign-up or sign-in address. Anything odd is dropped. */
export function wanted(q: Record<string, string | string[] | undefined>): Wanted {
  return {
    plan: isPlan(q.plan) ? q.plan : undefined,
    interval: q.interval === "month" || q.interval === "year" ? q.interval : undefined,
    role: q.role === "player" || q.role === "coach" ? q.role : undefined,
    code: findCode(q.code)?.code,
    next: q.next ? safeNext(q.next) : undefined,
  };
}
