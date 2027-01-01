"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { SIDES, WHO, type Side } from "@/lib/sport-pages";
import { keptUtm } from "@/lib/utm";
import { Err, useSubmit } from "./forms";

const PROMISE = "We'll only email you about Tapd. Unsubscribe anytime.";
const Done = ({ children }: { children: React.ReactNode }) => <p role="status" className="rounded-lg border border-accent-hi/50 bg-accent/15 p-5 text-lg font-semibold">{children}</p>;

function Pick<T extends string>({ label, name, options }: { label: string; name: string; options: readonly (readonly [T, string])[] }) {
  return <fieldset><legend className="label">{label}</legend><div className="grid auto-cols-fr grid-flow-col gap-2">{options.map(([id, text]) =>
    <label key={id} className="grid h-11 cursor-pointer place-items-center rounded-md border border-white/15 px-2 text-sm font-semibold transition-colors hover:border-white/30 has-checked:border-accent-hi has-checked:bg-accent has-checked:text-[#0a0a0a] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-hi">
      <input type="radio" name={name} value={id} required defaultChecked={options.length === 1} className="sr-only" />{text}</label>)}</div></fieldset>;
}

/** Saves someone's place for a sport that isn't live yet. */
export function EarlyAccess({ sport, name, sides }: { sport: string; name: string; sides: Side[] }) {
  const [done, setDone] = useState(false), { busy, error, go } = useSubmit();
  if (done) return <Done>You&apos;re on the {name} list. We&apos;ll email you when it&apos;s ready.</Done>;
  return (
    <form className="panel grid gap-5 p-5 sm:p-7" onSubmit={(e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      go(async () => { await api("/api/waitlist", "POST", { ...b, sport, utm: keptUtm() }); setDone(true); });
    }}>
      <div><h2 className="text-xl leading-tight font-semibold">Get early access to {name}</h2><p className="mt-1.5 text-dim">It&apos;s free to join.</p></div>
      <Pick label="Which team?" name="side" options={SIDES.filter(([id]) => sides.includes(id))} />
      <Pick label="I'm a" name="who" options={WHO} />
      <label><span className="label">Email</span><input type="email" name="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className="field h-12" /></label>
      <p className="text-sm text-dim">{PROMISE}</p>
      <Err>{error}</Err>
      <button className="btn btn-go btn-lg" disabled={busy}>Get Early Access</button>
    </form>
  );
}

/** Saves a sport nobody has listed yet. The email is up to them. */
export function TellUs() {
  const [done, setDone] = useState(false), { busy, error, go } = useSubmit();
  return (
    <div className="mt-6 grid items-center gap-5 rounded-lg border border-white/10 bg-panel p-5 sm:p-7 lg:grid-cols-[1fr_1.4fr] lg:gap-10">
      <div><h3 className="text-xl font-semibold">Don&apos;t see your sport? Tell us.</h3><p className="mt-1 text-dim">If you compete in it, we want to know about it.</p></div>
      {done ? <Done>Got it. Thanks for telling us.</Done> : <form onSubmit={(e) => {
        e.preventDefault();
        const b = Object.fromEntries(new FormData(e.currentTarget));
        go(async () => { await api("/api/waitlist", "POST", { ...b, utm: keptUtm() }); setDone(true); });
      }}>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><input name="typed" required maxLength={60} aria-label="Your sport" placeholder="Your sport" className="field h-12" />
          <input type="email" name="email" maxLength={200} autoComplete="email" aria-label="Email address (optional)" placeholder="Email (optional)" className="field h-12" />
          <button className="btn h-12 border-white bg-white text-ink hover:border-white hover:bg-white/90" disabled={busy}>Tell Us</button></div>
        <p className="mt-2 text-sm text-dim">{PROMISE}</p><div className="mt-2 empty:hidden"><Err>{error}</Err></div></form>}
    </div>
  );
}
