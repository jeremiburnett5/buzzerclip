"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

export function Waitlist() {
  const [done, setDone] = useState(false);
  const { busy, error, go } = useSubmit();
  if (done) return <p role="status" className="text-lg font-semibold">You&apos;re on the list. We&apos;ll email you when your sport is ready.</p>;
  return (
    <form className="w-full max-w-md" onSubmit={(e) => {
      e.preventDefault();
      const email = new FormData(e.currentTarget).get("email");
      go(async () => { await api("/api/waitlist", "POST", { email }); setDone(true); });
    }}>
      <div className="flex gap-2"><input type="email" name="email" required maxLength={200} autoComplete="email" aria-label="Email address" placeholder="you@example.com" className="field h-12" />
        <button className="btn h-12 border-white bg-white text-ink hover:border-white hover:bg-white/90" disabled={busy}>Join the waitlist</button></div>
      <div className="mt-2 [&_p]:font-semibold [&_p]:text-white"><Err>{error}</Err></div>
    </form>
  );
}
