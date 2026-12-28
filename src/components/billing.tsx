"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Problem } from "./checkout";
import { Err, useSubmit } from "./forms";

export function ManageBilling({ main, children }: { main?: boolean; children: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; setup: boolean } | null>(null);
  return <div className="grid justify-items-start gap-3">
    <button type="button" className={`btn ${main ? "btn-go" : ""}`} disabled={busy} onClick={async () => {
      setBusy(true); setProblem(null);
      try { location.assign((await api<{ url: string }>("/api/billing/portal", "POST")).url); }
      catch (e) { setProblem({ text: (e as Error).message, setup: e instanceof ApiError && e.code === "setup" }); setBusy(false); }
    }}>{busy ? "Opening Stripe" : children}</button><Problem problem={problem} /></div>;
}

/** Two clicks, since it also ends the plan. */
export function RefundButton({ what }: { what: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const { busy, error, go } = useSubmit();
  return <section className="panel grid justify-items-start gap-4 p-6">
    <div><h2 className="h2">First-Reel Guarantee</h2>
      <p className="mt-1 max-w-prose text-dim">{sure ? `This refunds your ${what} in full and ends it now. Exports lock again, and your recruiting page closes unless you have another purchase.` : "First reel not worth sending to a coach? Get a full refund within 7 days of buying."}</p></div>
    <div className="flex flex-wrap gap-3">
      <button type="button" className={`btn ${sure ? "border-bad text-bad" : ""}`} disabled={busy} onClick={() => sure ? go(async () => { await api("/api/billing/refund", "POST"); router.replace("/billing?notice=refunded"); router.refresh(); }) : setSure(true)}>{busy ? "Sending refund" : sure ? "Yes, Refund Me" : "Request First-Reel Refund"}</button>
      {sure && !busy && <button type="button" className="btn" onClick={() => setSure(false)}>Keep My Plan</button>}</div>
    <Err>{error}</Err></section>;
}
