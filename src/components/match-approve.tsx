"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

type Row = { id: string; name: string; division: string; conference: string; state: string; score: number; why: string[] };

export function MatchApprove({ playerId, list, approved, adult, parentEmail }: { playerId: string; list: Row[]; approved: boolean; adult: boolean; parentEmail: string }) {
  const [keep, setKeep] = useState(() => new Set(list.map((r) => r.id)));
  const [grown, setGrown] = useState(adult), [parent, setParent] = useState(parentEmail), [yes, setYes] = useState(approved && !adult), [said, setSaid] = useState("");
  const router = useRouter(), { busy, error, go } = useSubmit();
  return (
    <section id="approve" className="panel mb-6 grid scroll-mt-20 gap-4 p-5">
      <h2 className="h2">Approve the college list</h2>
      <p className="text-dim">Tapd matched {list.length} programs that fit this athlete. Uncheck any school you don&apos;t want. Under 18, a parent or guardian has to approve before any email goes to a coach. After that, you still approve each email.</p>
      <ul className="grid max-h-80 gap-1 overflow-y-auto">{list.map((r) => <li key={r.id}><label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={keep.has(r.id)} onChange={() => setKeep((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />
        <span><b className="font-semibold">{r.name}</b> <span className="text-dim">{r.division}, {r.conference}, {r.state}</span></span></label></li>)}</ul>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-accent" checked={grown} onChange={(e) => setGrown(e.target.checked)} />This athlete is 18 or older</label>
      {!grown && <><label className="max-w-md"><span className="label">Parent or guardian&apos;s email</span><input className="field" type="email" value={parent} onChange={(e) => setParent(e.target.value)} /></label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-accent" checked={yes} onChange={(e) => setYes(e.target.checked)} />I&apos;m this athlete&apos;s parent or guardian, and I approve emailing these colleges</label></>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-go" disabled={busy || keep.size < 1} onClick={() => go(async () => {
          await api(`/api/matches/${playerId}`, "POST", { ids: [...keep], approve: true, adult: grown, parent_email: parent, parent_ok: !grown && yes });
          setSaid("List approved. Now read and approve each email below."); router.refresh();
        })}>{approved ? "Save This List" : "Approve This List"}</button>
        {approved && <><button type="button" className="btn" disabled={busy} onClick={() => go(async () => {
          const r = await api<{ sent: number; waiting: number; test: boolean }>("/api/outreach/send", "POST", { player_id: playerId });
          const drafts = r.waiting ? ` ${r.waiting} ${r.waiting === 1 ? "draft is" : "drafts are"} waiting for you to read and approve below.` : "";
          setSaid((r.test ? `Test mode: ${r.sent} approved ${r.sent === 1 ? "email" : "emails"} recorded. Nothing was sent to a real coach.` : `${r.sent} approved ${r.sent === 1 ? "email" : "emails"} sent.`) + drafts); router.refresh();
        })}>Send Approved Emails</button>
        <button type="button" className="btn" disabled={busy} onClick={() => go(async () => { await api(`/api/matches/${playerId}`, "POST", { revoke: true }); setYes(false); setGrown(false); setSaid("Approval taken back. No email goes out, and follow-ups stop."); router.refresh(); })}>Take Back Approval</button></>}
      </div>
      <p className="text-sm text-dim" role="status">{said}</p><Err>{error}</Err>
    </section>
  );
}
