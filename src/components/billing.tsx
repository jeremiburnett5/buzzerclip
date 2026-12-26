"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Problem } from "./checkout";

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
