"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { api } from "@/lib/client";
import { ContactFields, Err, Field, PlayerFields, useSubmit } from "./forms";

export function AthleteForm({ code, focus }: { code: string; focus: boolean }) {
  const router = useRouter();
  const { busy, error, go } = useSubmit();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!focus) return;
    form.current?.scrollIntoView({ block: "start" });
    form.current?.querySelector<HTMLInputElement>("[name=name]")?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <form ref={form} className="panel grid grid-cols-2 gap-4 p-5 sm:grid-cols-6 sm:p-6" onSubmit={(e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.currentTarget));
      go(async () => { const { id } = await api<{ id: string }>("/api/athletes", "POST", b); router.push(`/athlete/${id}`); });
    }}>
      <h2 className="h2 col-span-full">New profile</h2>
      <PlayerFields strict />
      <Field label="Team" name="team" maxLength={60} placeholder="Westside Wolves" className="col-span-2 sm:col-span-3" />
      <Field label="Promo code (optional)" name="code" maxLength={20} defaultValue={code} autoComplete="off" className="col-span-2 sm:col-span-3" style={{ textTransform: "uppercase" }} />
      <ContactFields />
      <div className="col-span-full flex flex-wrap items-center gap-4"><button className="btn btn-go" disabled={busy}>Create profile</button><Err>{error}</Err></div>
    </form>
  );
}
