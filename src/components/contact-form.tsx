"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { CONTACT_WHO } from "@/lib/contact-form";
import { Err, Field, useSubmit } from "./forms";

export function ContactForm({ about, message }: { about: string; message: string }) {
  const [done, setDone] = useState(false), { busy, error, go } = useSubmit();
  if (done) return <div role="status" className="panel p-6 sm:p-8"><h2 className="h2">Got it. Your message is in.</h2><p className="mt-2 text-lg text-dim">We read every one, and we&apos;ll write back to the email you gave us.</p></div>;
  return (
    <form className="panel relative grid gap-5 p-5 sm:p-8" onSubmit={(e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      go(async () => { await api("/api/contact", "POST", { ...b, about }); setDone(true); });
    }}>
      <Field label="Your name" name="name" required maxLength={80} autoComplete="name" />
      <Field label="Email" name="email" type="email" required maxLength={200} autoComplete="email" />
      <fieldset><legend className="label">I&apos;m a</legend><div className="grid auto-cols-fr grid-flow-col gap-2">{CONTACT_WHO.map(([id, text]) =>
        <label key={id} className="grid h-11 cursor-pointer place-items-center border border-white/15 px-2 text-sm font-semibold transition-colors hover:border-white/30 has-checked:border-accent has-checked:bg-accent has-checked:text-[#0a0a0a] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
          <input type="radio" name="who" value={id} required className="sr-only" />{text}</label>)}</div></fieldset>
      <label><span className="label">Message</span><textarea name="message" required minLength={5} maxLength={4000} defaultValue={message} className="field h-44 resize-y py-2.5" /></label>
      {/* A trap for bots. People don't see it, and screen readers and the Tab key skip it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <Err>{error}</Err>
      <button className="btn btn-go btn-lg" disabled={busy}>{busy ? "Sending" : "Send Message"}</button>
    </form>
  );
}
