"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, Field, useSubmit } from "./forms";

export function ForgotForm() {
  const { busy, error, go } = useSubmit();
  const [sent, setSent] = useState("");
  if (sent) return <div className="panel grid gap-4 p-6 sm:p-8" role="status"><h1 className="h1">Check your email</h1>
    <p className="text-dim">If <b className="font-semibold break-words text-chalk">{sent}</b> has an account, a link to choose a new password is on its way. It works for one hour.</p>
    <p className="text-sm text-dim">Nothing after a few minutes? Look in spam, or <button type="button" className="cursor-pointer font-semibold text-chalk underline underline-offset-2" onClick={() => setSent("")}>try again</button>.</p></div>;
  return (
    <form className="panel grid gap-5 p-6 sm:p-8" onSubmit={(e) => {
      e.preventDefault();
      const email = String(new FormData(e.currentTarget).get("email")).trim();
      go(async () => { await api("/api/auth/forgot", "POST", { email }); setSent(email); });
    }}>
      <div><h1 className="h1">Forgot your password?</h1><p className="mt-1.5 text-dim">Enter your email and we&apos;ll send you a link to choose a new one.</p></div>
      <Field label="Email" name="email" type="email" required maxLength={200} autoComplete="email" />
      <Err>{error}</Err>
      <button className="btn btn-go" disabled={busy}>{busy ? "Sending" : "Send Link"}</button>
      <p className="text-center text-sm"><Link href="/login" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Back to sign in</Link></p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { busy, error, go } = useSubmit();
  return (
    <form className="panel grid gap-5 p-6 sm:p-8" onSubmit={(e) => {
      e.preventDefault();
      const password = new FormData(e.currentTarget).get("password");
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load, so every part of the app notices the change
      go(async () => { await api("/api/auth/reset", "POST", { token, password }); location.assign("/dashboard"); });
    }}>
      <div><h1 className="h1">Choose a new password</h1><p className="mt-1.5 text-dim">You&apos;ll be signed out everywhere else.</p></div>
      <div><Field label="New password" name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /><p className="mt-1.5 text-sm text-dim">At least 8 characters.</p></div>
      <Err>{error}</Err>
      <button className="btn btn-go" disabled={busy}>Save and Sign In</button>
    </form>
  );
}
