"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { clock, playType, type Reel, type ReelKind, type Tag } from "@/lib/types";
import { useAccount, useGate } from "./account-ui";
import { DeleteButton, Err, useSubmit } from "./forms";
import { Star } from "./icons";

export const PAGE_CLOSED = "Your recruiting page opens for coaches once you have a plan. Until then, only you can see it.";
const NAME = { coach: "Coach reel", social: "Social reel" };

export function ReelButtons({ playerId, tags, onMade }: { playerId: string; tags: string[]; onMade: () => void }) {
  const { busy, error, go } = useSubmit(), gate = useGate();
  const make = (kind: ReelKind) => go(() => gate(async () => { await api(`/api/players/${playerId}/reels`, "POST", { kind, tags }); onMade(); }));
  return (
    <div className="grid gap-2">
      <div className="grid gap-2">
        <button className="btn btn-go" disabled={busy || tags.length === 0} onClick={() => make("coach")}>Make 16:9 Coach Reel</button>
        <button className="btn btn-go" disabled={busy || tags.length === 0} onClick={() => make("social")}>Make 9:16 Social Reel</button></div>
      <Err>{error}</Err>
    </div>
  );
}

type StudioClip = Tag & { title: string };

export function Studio({ playerId, name, clips, top, initial, share, sample }:
  { playerId: string; name: string; clips: StudioClip[]; top: Record<ReelKind, string[]>; initial: Reel[]; share: string; sample: boolean }) {
  const [reels, setReels] = useState(initial);
  const [picked, setPicked] = useState<string[]>(top.coach);
  const [copied, setCopied] = useState(""), { live, upgrade } = useAccount();
  const load = useCallback(async () => {
    try { setReels((await api<{ reels: Reel[] }>(`/api/players/${playerId}/reels`)).reels); } catch { /* next tick retries */ }
  }, [playerId]);
  const working = reels.some((r) => r.status === "queued" || r.status === "rendering");
  useEffect(() => { if (!working) return; const t = setInterval(load, 1200); return () => clearInterval(t); }, [working, load]);
  const total = clips.filter((c) => picked.includes(c.id)).reduce((n, c) => n + c.end - c.start, 0);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="min-w-0">
        <h2 className="h2 mb-4">Reels</h2>
        {!reels.length && <p className="text-dim">No reels yet. Pick clips and make one.</p>}
        <ul className="grid gap-5 sm:grid-cols-2">
          {reels.map((r) => (
            <li key={r.id} className="panel overflow-hidden">
              <div className="grid h-72 place-items-center bg-black">
                {r.status === "ready" ? <video controls playsInline preload="none" poster={`/media/reel/${r.id}?poster`} src={`/media/reel/${r.id}`} className="h-72 w-full object-contain" />
                  : r.status === "failed" ? <p className="p-4 text-sm break-words text-bad">{r.error}</p>
                    : <div className="w-2/3 text-center" role="status"><p className="stat text-3xl">{Math.round(r.progress * 100)}%</p><p className="text-sm text-dim">{r.status === "queued" ? "Waiting its turn" : "Cutting clips"}</p></div>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div><p className="font-semibold">{NAME[r.kind]}</p><p className="text-sm text-dim">{r.kind === "coach" ? "16:9" : "9:16"}, {r.clip_count} {r.clip_count === 1 ? "clip" : "clips"}{r.duration ? `, ${clock(r.duration)}` : ""}</p></div>
                <div className="flex gap-2">{r.status === "ready" && <a className="btn btn-sm" href={`/media/reel/${r.id}?download`}>Download</a>}
                  {(r.status === "ready" || r.status === "failed") && <span onClick={() => setTimeout(load, 400)}><DeleteButton url={`/api/reels/${r.id}`} what="reel" /></span>}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <aside className="grid gap-6">
        <section className="panel p-5">
          <h2 className="h2 mb-3">Recruiting page</h2>
          <p className="mb-4 text-sm text-dim">Shows the newest coach reel, bio and play counts to anyone with the link.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={async () => {
              if (!live && !sample) return upgrade(PAGE_CLOSED);
              const url = `${location.origin}${share}`;
              try { await navigator.clipboard.writeText(url); setCopied("Link copied."); } catch { setCopied(url); }
            }}>Copy link</button>
            <Link className="btn" href={`${share}?owner=1`} target="_blank">Preview</Link></div>
          <p className="mt-2 text-sm break-all text-dim" role="status">{copied}</p>
        </section>
        <section className="panel">
          <div className="grid gap-3 border-b border-line p-5">
            <h2 className="h2">Clips</h2>
            <p className="text-sm text-dim">{picked.length} picked, {clock(total)} long. They play in the order you pick them.</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-sm" onClick={() => setPicked(top.coach)}>Best clips</button>
              <button className="btn btn-sm" onClick={() => setPicked(top.social)}>Best 60 seconds</button>
              <button className="btn btn-sm" onClick={() => setPicked([])}>Clear</button></div>
            <ReelButtons playerId={playerId} tags={picked} onMade={load} />
          </div>
          <ul className="max-h-[480px] divide-y divide-line overflow-y-auto">
            {!clips.length && <li className="p-5 text-dim">Tag some plays for {name} in a game first.</li>}
            {clips.map((c) => { const n = picked.indexOf(c.id); return (
              <li key={c.id}><label className="flex min-h-14 cursor-pointer items-center gap-3 px-5 py-2 hover:bg-raise">
                <input type="checkbox" className="size-5 accent-accent" checked={n >= 0} onChange={() => setPicked(n >= 0 ? picked.filter((x) => x !== c.id) : [...picked, c.id])} />
                <span className="num w-5 text-accent-hi">{n >= 0 ? n + 1 : ""}</span>
                <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 font-semibold">{playType(c.type).label}{!!c.starred && <span className="text-accent-hi"><Star on /></span>}</span>
                  <span className="block truncate text-sm text-dim">{c.title}, {clock(c.t)}</span></span>
                <span className="stat text-sm text-dim">{(c.end - c.start).toFixed(0)}s</span></label></li>); })}
          </ul>
        </section>
      </aside>
    </div>
  );
}
