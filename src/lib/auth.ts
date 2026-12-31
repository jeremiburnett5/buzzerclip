import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { db, newId, one, run } from "./db";
import { devUnlock } from "./env";
import type { Plan, Role } from "./plans";

export type User = {
  id: string; email: string; passwordHash: string; name: string; role: Role; plan: Plan;
  stripeCustomerId: string | null; stripeSubscriptionId: string | null; planExpiresAt: string | null;
  gameCredits: number; referredByCode: string | null; createdAt: string;
};

const COOKIE = "tapd_session", DAYS = 30;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 };

let warned = false;
function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production" && !warned) { warned = true; console.warn("[auth] SESSION_SECRET isn't set. Add a long random value before putting this online."); }
  return "tapd-development-only";
}
const sign = (token: string) => createHmac("sha256", secret()).update(token).digest("base64url");
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
// Only a hash of the token is stored, so a copy of the database can't be used to sign in.
const stored = (token: string) => createHash("sha256").update(token).digest("hex");

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64, COST).toString("hex")}`;
}
const NOBODY = `${"0".repeat(32)}:${"0".repeat(128)}`;
/** Does the same work when there is no such account, so timing doesn't reveal who has one. */
export function checkPassword(password: string, hash = NOBODY) {
  const [salt, want] = hash.split(":");
  return same(scryptSync(password, salt, 64, COST).toString("hex"), want) && hash !== NOBODY;
}

const https = (req: Request) => (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol).startsWith("https");

export async function startSession(req: Request, userId: string) {
  const token = randomBytes(32).toString("base64url");
  run("DELETE FROM sessions WHERE expiresAt < datetime('now')");
  run("INSERT INTO sessions (id,userId,expiresAt) VALUES (?,?,datetime('now',?))", stored(token), userId, `+${DAYS} days`);
  (await cookies()).set(COOKIE, `${token}.${sign(token)}`, { httpOnly: true, sameSite: "lax", secure: https(req), path: "/", maxAge: DAYS * 86400 });
}

async function token() {
  const [t, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  return t && sig && same(sig, sign(t)) ? t : null;
}

export async function endSession() {
  const t = await token();
  if (t) run("DELETE FROM sessions WHERE id=?", stored(t));
  (await cookies()).delete(COOKIE);
}

/** Who is signed in, or null. Looked up once per page. */
export const currentUser = cache(async (): Promise<User | null> => {
  const t = await token();
  const u = (t && one<User>("SELECT u.* FROM sessions s JOIN users u ON u.id=s.userId WHERE s.id=? AND s.expiresAt > datetime('now')", stored(t))) || null;
  return u && devUnlock() ? { ...u, plan: u.role === "coach" ? "program" : "athlete", planExpiresAt: null } : u;
});

export const findUser = (email: string) => one<User>("SELECT * FROM users WHERE email=?", email);
export function createUser(u: { email: string; password: string; name: string; role: Role; code: string | null; utm: string }) {
  const id = newId();
  run("INSERT INTO users (id,email,passwordHash,name,role,referredByCode,utm) VALUES (?,?,?,?,?,?,?)", id, u.email, hashPassword(u.password), u.name, u.role, u.code, u.utm);
  return id;
}

// Wrong passwords per email, kept in memory: 10 tries, then a 15 minute wait.
const tries = new Map<string, { n: number; until: number }>();
export function tooMany(email: string) {
  const t = tries.get(email);
  if (t && t.until < Date.now()) tries.delete(email);
  return (tries.get(email)?.n ?? 0) >= 10;
}
export function missed(email: string) {
  if (tries.size > 10_000) tries.clear();
  tries.set(email, { n: (tries.get(email)?.n ?? 0) + 1, until: Date.now() + 15 * 60_000 });
}
export const forgive = (email: string) => tries.delete(email);

/** Makes a link token for choosing a new password. It lasts an hour. Null after 3 in 15 minutes, so nobody's inbox gets flooded. */
export function newReset(userId: string) {
  run("DELETE FROM password_resets WHERE expiresAt < datetime('now','-1 day')");
  if (one<{ n: number }>("SELECT count(*) n FROM password_resets WHERE userId=? AND expiresAt > datetime('now','+45 minutes')", userId)!.n >= 3) return null;
  const token = randomBytes(32).toString("base64url");
  run("INSERT INTO password_resets (id,userId,tokenHash,expiresAt) VALUES (?,?,?,datetime('now','+1 hour'))", newId(), userId, stored(token));
  return token;
}
export const resetFor = (token: string) => one<{ id: string; userId: string }>("SELECT id, userId FROM password_resets WHERE tokenHash=? AND usedAt IS NULL AND expiresAt > datetime('now')", stored(token));

/** Sets the password, and signs out everywhere. Every other link for the account stops working too. Answers whose it was, or null. */
export function resetPassword(token: string, password: string) {
  const passwordHash = hashPassword(password);
  return db().transaction(() => {
    const r = resetFor(token);
    if (!r) return null;
    run("UPDATE password_resets SET usedAt=datetime('now') WHERE userId=? AND usedAt IS NULL", r.userId);
    run("UPDATE users SET passwordHash=? WHERE id=?", passwordHash, r.userId);
    run("DELETE FROM sessions WHERE userId=?", r.userId);
    forgive(one<User>("SELECT * FROM users WHERE id=?", r.userId)!.email);
    return r.userId;
  })();
}
