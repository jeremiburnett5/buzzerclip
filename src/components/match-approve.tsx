"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { Err, useSubmit } from "./forms";

type Row = { id: string; name: string; division: string; conference: string; state: string; score: number; why: string[] };

export function MatchApprove({ playerId, list, approved, adult, parentEmail }: { playerId: string; list: Row[]; approved: boolean; adult: boolean; parentEmail: string }) {
  const [keep, setKeep] = useState(() => new Set(list.map((r) => r.id)));
  const [ok, setOk] = useState(approved), [grown, setGrown] = useState(adult), [parent, setParent] = useState(parentEmail), [said, setSaid] = useState("");
  const { busy, error, go } = useSubmit();
  return (
    <section className="panel mb-6 grid gap-4 p-5">
      <h2 className="h2">Approve the college list</h2>
      <p className="text-dim">Tapd matched {list.length} programs that fit this athlete. Nothing sends until the athlete or a parent approves the list. Uncheck any school you don&apos;t want.</p>
      <ul className="grid max-h-80 gap-2 overflow-y-auto">{list.map((r) => <li key={r.id} className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 size-4" checked={keep.has(r.id)} onChange={() => setKeep((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />
        <span><b className="font-semibold">{r.name}</b> <span className="text-dim">{r.division}, {r.conference}, {r.state}</span></span></li>)}</ul>
      <label className="flex items-center gap-3"><input type="checkbox" className="size-4" checked={grown} onChange={(e) => setGrown(e.target.checked)} />This athlete is 18 or older</label>
      {!grown && <label><span className="label">Parent email</span><input className="field" type="email" value={parent} onChange={(e) => setParent(e.target.value)} /></label>}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-go" disabled={busy || keep.size < 1} onClick={() => go(async () => {
          await api(`/api/matches/${playerId}`, "POST", { ids: [...keep], approve: true, adult: grown, parent_email: parent, parent_ok: !grown });
          setOk(true); setSaid("List approved. Outreach stays in test mode, so no real email goes out.");
        })}>{ok ? "List approved" : "Approve this list"}</button>
        <button className="btn" disabled={busy || !ok} onClick={() => go(async () => {
          const r = await api<{ sent: number; test: boolean }>("/api/outreach/send", "POST", { player_id: playerId });
          setSaid(`${r.test ? "Test mode: " : ""}${r.sent} ${r.sent === 1 ? "email" : "emails"} recorded. Nothing was sent to a real coach.`);
        })}>Send in test mode</button>
      </div>
      <p className="text-sm text-dim" role="status">{said}</p><Err>{error}</Err>
    </section>
  );
}
