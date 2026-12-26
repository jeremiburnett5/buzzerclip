"use client";
import { useEffect, useRef, useState } from "react";
import { PLAY_TYPES, type Player, type Tag } from "@/lib/types";

/** Every tagged play in the game, counted by player, with team totals. It's only as complete as the tagging, and says so. */
export function BoxScore({ title, tags, players, onClose }: { title: string; tags: Tag[]; players: Player[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [said, setSaid] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);
  const close = () => { dialog.current?.close(); onClose(); };
  const count = (list: Tag[]) => PLAY_TYPES.map((p) => list.filter((t) => t.type === p.id).length);
  const none = tags.filter((t) => !players.some((p) => p.id === t.player_id));
  const rows = [...players.map((p) => ({ id: p.id, name: `#${p.jersey} ${p.name}`, tags: tags.filter((t) => t.player_id === p.id) })), ...(none.length ? [{ id: "none", name: "No player", tags: none }] : [])];
  const copy = async () => {
    const lines = [["Player", ...PLAY_TYPES.map((p) => p.label), "All"], ...rows.map((r) => [r.name, ...count(r.tags), r.tags.length]), ["Team", ...count(tags), tags.length]];
    try { await navigator.clipboard.writeText(`${title}\n${lines.map((l) => l.join("\t")).join("\n")}`); setSaid("Copied. It pastes into Sheets or Excel as a table."); } catch { setSaid("Copying is blocked here."); }
  };
  const num = "px-2 py-2.5 tabular-nums";
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="box-title" className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-panel text-chalk backdrop:bg-black/75 open:flex open:flex-col sm:m-auto sm:h-fit sm:max-h-[88dvh] sm:max-w-4xl sm:rounded-lg sm:border sm:border-white/10">
      <header className="flex items-start justify-between gap-4 border-b border-line p-4 sm:p-5">
        <div className="min-w-0"><h2 id="box-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">Box Score</h2><p className="mt-0.5 text-sm break-words text-dim">{title}</p></div>
        <button type="button" className="btn btn-sm shrink-0" onClick={close}>Close</button></header>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        {tags.length ? <table className="w-full text-center text-sm">
          <thead className="sticky top-0 z-10 bg-panel text-xs text-dim"><tr><th className="sticky left-0 bg-panel px-4 py-2.5 text-left font-medium">Player</th>{PLAY_TYPES.map((p) => <th key={p.id} className="px-2 font-medium whitespace-nowrap">{p.label}</th>)}<th className="px-4 font-medium">All</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><th className="sticky left-0 max-w-40 truncate bg-panel px-4 text-left font-semibold sm:max-w-none">{r.name}</th>
            {count(r.tags).map((n, i) => <td key={i} className={`${num} ${n ? "font-semibold" : "text-dim"}`}>{n}</td>)}<td className={`${num} font-semibold`}>{r.tags.length}</td></tr>)}</tbody>
          <tfoot><tr className="border-t border-white/20 font-semibold"><th className="sticky left-0 bg-panel px-4 text-left">Team</th>{count(tags).map((n, i) => <td key={i} className={num}>{n}</td>)}<td className={num}>{tags.length}</td></tr></tfoot>
        </table> : <p className="p-5 text-dim">No plays are tagged in this game yet. Tag plays under the film and they show up here.</p>}
      </div>
      <footer className="flex flex-wrap items-center gap-3 border-t border-line p-4 sm:px-5"><button type="button" className="btn btn-sm" disabled={!tags.length} onClick={copy}>Copy Box Score</button>
        <p className="text-sm text-dim" role="status">{said || "Counts the plays you tagged, not official stats."}</p></footer>
    </dialog>
  );
}
