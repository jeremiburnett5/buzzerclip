"use client";
import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { authUrl, PLANS, priceLine, type Role, type Wanted } from "@/lib/plans";
import { keptUtm } from "@/lib/utm";
import { Err, Field, useSubmit } from "./forms";
import { ROLES, Segmented } from "./role";

export function AuthForm({ mode, want }: { mode: "signup" | "login"; want: Wanted }) {
  const { busy, error, go } = useSubmit();
  const [role, setRole] = useState<Role>(want.role ?? (want.plan ? PLANS[want.plan].role : "player"));
  const up = mode === "signup", home = role === "coach" && up ? "/dashboard?role=coach" : "/dashboard";
  return (
    <form className="panel grid gap-5 p-6 sm:p-8" onSubmit={(e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      go(async () => {
        await api(`/api/auth/${mode}`, "POST", up ? { ...b, role, code: want.code, utm: keptUtm() } : b);
        const next = want.next ?? home;
        if (!want.plan) return location.assign(next);
        try { location.assign((await api<{ url: string }>("/api/billing/checkout", "POST", { plan: want.plan, interval: want.interval, promoCode: want.code, next })).url); }
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load, so every part of the app notices the change
        catch (x) { location.assign(`/billing?${new URLSearchParams({ notice: (x instanceof ApiError && x.code) || "failed", next })}`); }
      });
    }}>
      <div><h1 className="h1">{up ? "Create your account" : "Sign in"}</h1>
        <p className="mt-1.5 text-dim">{want.plan ? <>{PLANS[want.plan].name}, {want.plan === "first_game" && want.code ? "$7 with your promo code" : priceLine(want.plan, want.interval ?? "year")}. Payment is the next step.</>
          : up ? "Your first game is free to upload, sort and tag. No card needed. You pay when you want finished reels." : "Pick up where you left off."}</p></div>
      {up && <Segmented label="I am a" options={ROLES} value={role} onPick={setRole} />}
      {up && <Field label="Your name" name="name" required maxLength={60} autoComplete="name" />}
      <Field label="Email" name="email" type="email" required maxLength={200} autoComplete="email" />
      <div><Field label="Password" name="password" type="password" required minLength={up ? 8 : undefined} maxLength={200} autoComplete={up ? "new-password" : "current-password"} />
        {up ? <p className="mt-1.5 text-sm text-dim">At least 8 characters.</p> : <p className="mt-1.5 text-sm"><Link href="/forgot-password" className="inline-flex min-h-11 items-center text-dim underline underline-offset-2 hover:text-chalk">Forgot password?</Link></p>}</div>
      {up && <p className="text-sm text-dim">We&apos;ll only email you about Tapd. Unsubscribe anytime.</p>}
      <Err>{error}</Err>
      <button className="btn btn-go" disabled={busy}>{up ? want.plan ? "Continue to Payment" : "Create Account" : "Sign In"}</button>
      {up && <p className="text-center text-sm text-dim">By creating an account you agree to the <Link href="/terms" className="inline-block py-1 font-semibold text-chalk underline underline-offset-2">Terms</Link> and <Link href="/privacy" className="inline-block py-1 font-semibold text-chalk underline underline-offset-2">Privacy</Link> policy.</p>}
      <p className="text-center text-sm text-dim">{up ? "Already have an account? " : "New to Tapd? "}<Link href={authUrl(up ? "login" : "signup", want)} className="inline-flex min-h-11 items-center font-semibold text-chalk underline underline-offset-2">{up ? "Sign in" : "Create an account"}</Link></p>
    </form>
  );
}
