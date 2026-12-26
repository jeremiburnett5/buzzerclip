import "server-only";
import { one } from "./db";
import { str } from "./http";
import { PLANS, PROMO_CENTS } from "./plans";

export const PASS_PRICE = PLANS.first_game.once! / 100, PROMO_PRICE = PROMO_CENTS / 100;
export type PromoCode = { code: string; owner: string; player_id: string | null; userId: string | null; created_at: string };

export const findCode = (v: unknown) => one<PromoCode>("SELECT * FROM promo_codes WHERE code=?", str(v, 20).toUpperCase());
