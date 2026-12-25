import "server-only";
import { newId, one, run } from "./db";
import { str } from "./http";

export const PASS_PRICE = 9, PROMO_PRICE = 7;
export type PromoCode = { code: string; owner: string; player_id: string | null; created_at: string };

export const findCode = (v: unknown) => one<PromoCode>("SELECT * FROM promo_codes WHERE code=?", str(v, 20).toUpperCase());
/** Counts one use per new profile. When checkout exists, call this after payment instead. */
export const recordUse = (code: PromoCode, playerId: string) =>
  run("INSERT OR IGNORE INTO referrals (id,code,player_id,price) VALUES (?,?,?,?)", newId(), code.code, playerId, PROMO_PRICE);
