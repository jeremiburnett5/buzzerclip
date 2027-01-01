"use client";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

/** Turns a recruiting page off for everyone but its owner, and back on. */
export function PageSwitch({ id, on, paid }: { id: string; on: boolean; paid: boolean }) {
  const router = useRouter(), { busy, error, go } = useSubmit();
  return (
    <section className="panel flex flex-wrap items-center justify-between gap-4 p-5" aria-label="Recruiting page">
      <div className="min-w-0 flex-1 basis-64"><h2 className="font-semibold">{on ? paid ? "Recruiting page is on" : "Recruiting page opens with a plan" : "Recruiting page is off"}</h2>
        <p className="mt-0.5 text-sm text-dim">{on ? "Take it down any time. The link stops working right away, and so do its reels." : "Only you can see it. Turn it back on and the same link works again."}</p></div>
      <button type="button" className={`btn ${on ? "" : "btn-go"}`} disabled={busy} onClick={() => go(async () => { await api(`/api/players/${id}/page`, "POST", { on: !on }); router.refresh(); })}>{on ? "Take Page Down" : "Put Page Back Up"}</button>
      <Err>{error}</Err>
    </section>
  );
}
