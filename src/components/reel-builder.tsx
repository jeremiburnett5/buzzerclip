"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { clock, INTRO, playType, type BuilderClip, type Framing, type Player, type ReelKind } from "@/lib/types";
import { useGate } from "./account-ui";
import { Err, useSubmit } from "./forms";
import { Star, Up } from "./icons";

type Row = BuilderClip & { on: boolean };
const FRAMES: [Framing, string, string][] = [["full", "Full Court", "Shows the whole court over a blurred background."], ["zoomed", "Zoomed", "Fills the screen and crops the sides. Best for close-up phone clips."]];

/** Last look before a reel is cut: which plays, in what order, and how long each one runs. */
export function ReelBuilder({ player, kind, onClose, onMade }: { player: Player; kind: ReelKind; onClose: () => void; onMade: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [framing, setFraming] = useState<Framing>("full");
  const [said, setSaid] = useState("");
  const { busy, error, go, setError } = useSubmit(), gate = useGate();
  const [pass, setPass] = useState<{ passes: number; unlocked: string[] }>({ passes: 0, unlocked: [] });
  const name = kind === "coach" ? "16:9 Coach Reel" : "9:16 Social Reel";

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let live = true;
    api<{ clips: BuilderClip[]; picks: string[]; passes: number; unlocked: string[] }>(`/api/players/${player.id}/clips?kind=${kind}`)
      .then((r) => { if (live) { setPass(r); setRows(r.clips.map((c) => ({ ...c, on: r.picks.includes(c.id) }))); } }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.id, kind]);

  const on = rows?.filter((r) => r.on) ?? [];
  const total = on.reduce((n, r) => n + r.end - r.start, 0) + (kind === "coach" && on.length ? INTRO : 0);
  const games = new Set(rows?.map((r) => r.game_id)).size > 1;
  const set = (id: string, b: Partial<Row>) => setRows((x) => x!.map((r) => (r.id === id ? { ...r, ...b } : r)));
  const move = (i: number, by: number, button: HTMLElement) => {
    const to = i + by;
    if (!rows || to < 0 || to >= rows.length) return;
    const next = [...rows];
    [next[i], next[to]] = [next[to], next[i]];
    setRows(next); setSaid(`${playType(rows[i].type).label} is now ${to + 1} of ${rows.length}`);
    // Moving a row in the page can drop keyboard focus.
    requestAnimationFrame(() => button.focus());
  };
  const locked = [...new Map(on.filter((r) => !pass.unlocked.includes(r.game_id)).map((r) => [r.game_id, r.title])).values()];
  const make = () => go(() => gate(async () => {
    await api(`/api/players/${player.id}/reels`, "POST", { kind, ...(kind === "social" && { framing }), clips: on.map(({ id, start, end }) => ({ id, start, end })) });
    onMade(); close();
  }));
  // Browsers can hold back the dialog's own close event, so buttons don't wait for it. Escape still uses it.
  const close = () => { dialog.current?.close(); onClose(); };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="builder-title" className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-panel text-chalk backdrop:bg-black/75 open:flex open:flex-col sm:m-auto sm:h-fit sm:max-h-[88dvh] sm:max-w-2xl sm:rounded-lg sm:border sm:border-white/10">
      <header className="grid gap-4 border-b border-line p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0"><h2 id="builder-title" className="text-xl leading-tight font-bold tracking-[-0.02em]">{name}</h2><p className="mt-0.5 text-sm break-words text-dim">#{player.jersey} {player.name}</p></div>
          <button type="button" className="btn btn-sm shrink-0" onClick={close}>Close</button></div>
        {kind === "social" && <fieldset><legend className="sr-only">Framing</legend>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-ink p-1">{FRAMES.map(([id, label]) => <label key={id}
            className="grid h-10 cursor-pointer place-items-center rounded-full text-sm font-semibold text-dim transition-colors hover:text-chalk has-checked:bg-white/14 has-checked:text-chalk has-focus-visible:outline-2 has-focus-visible:outline-accent-hi">
            <input type="radio" name="framing" className="sr-only" value={id} checked={framing === id} onChange={() => setFraming(id)} />{label}</label>)}</div>
          <p className="mt-2 text-sm text-dim">{FRAMES.find(([id]) => id === framing)![2]}</p></fieldset>}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {!rows && !error && <p className="p-5 text-dim" role="status">Loading plays</p>}
        {rows && !rows.length && <p className="p-5 text-dim">No plays are tagged for {player.name} yet. Pick jersey {player.jersey} under the film, then tap a play type right after each play.</p>}
        <ul className="divide-y divide-line">
          {rows?.map((r, i) => {
            const k = playType(r.type), what = `${k.label} at ${clock(r.t)}`;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2 sm:flex-nowrap sm:px-5">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={r.on} onChange={() => set(r.id, { on: !r.on })} aria-label={`Include ${what}`} />
                  <span className={`min-w-0 flex-1 ${r.on ? "" : "opacity-60"}`}>
                    <span className="flex items-center gap-1.5 font-semibold"><span className="size-2 shrink-0 rounded-full" style={{ background: k.color }} />{k.label}{!!r.starred && <span className="text-accent-hi" title="Starred"><Star on /></span>}</span>
                    <span className="block text-sm break-words text-dim tabular-nums">{clock(r.t)} · {Number((r.end - r.start).toFixed(1))}s{games && ` · ${r.title}`}</span></span></label>
                <div className="order-last flex basis-full gap-6 pt-1 pb-1.5 pl-8 sm:order-none sm:basis-auto sm:gap-4 sm:p-0">
                  {(["start", "end"] as const).map((edge) => {
                    const to = (by: number) => Math.min(r.length, Math.max(0, r[edge] + by));
                    const ok = (by: number) => { const n = to(by); return Math.abs(n - r[edge]) > 0.05 && (edge === "start" ? r.end - n : n - r.start) >= 1; };
                    return <div key={edge} role="group" aria-label={`${edge === "start" ? "Start" : "End"} of ${what}`} className="flex items-center gap-1">
                      <span className="mr-1 text-xs text-dim capitalize">{edge}</span>
                      {[-1, 1].map((by) => <button key={by} type="button" className={STEP} disabled={!ok(by)} aria-label={`Move ${edge} one second ${by < 0 ? "earlier" : "later"}`} onClick={() => set(r.id, { [edge]: to(by) })}>{by < 0 ? "−1s" : "+1s"}</button>)}</div>;
                  })}</div>
                <div className="flex">
                  {[-1, 1].map((by) => { const end = by < 0 ? i === 0 : i === rows.length - 1; return <button key={by} type="button" aria-disabled={end} aria-label={`Move ${what} ${by < 0 ? "up" : "down"}`} onClick={(e) => move(i, by, e.currentTarget)}
                    className={`grid h-11 w-9 place-items-center rounded-md ${end ? "opacity-30" : "cursor-pointer text-dim hover:bg-white/10 hover:text-chalk"} ${by > 0 ? "[&_svg]:rotate-180" : ""}`}><Up /></button>; })}</div>
              </li>);
          })}
        </ul>
        <p className="sr-only" role="status">{said}</p>
      </div>

      <footer className="grid gap-3 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        <p className="flex flex-wrap justify-between gap-x-4 text-sm"><span className="font-semibold tabular-nums" role="status">{on.length} {on.length === 1 ? "clip" : "clips"} · ~{clock(Math.round(total))}</span>
          {kind === "coach" && <span className="text-dim">Includes a {INTRO}s intro card</span>}</p>
        {!!locked.length && locked.length <= pass.passes && <p className="text-sm text-dim">This uses your First-Game Pass on {locked.join(" and ")}. More reels from {locked.length === 1 ? "that game" : "those games"} are included.</p>}
        <Err>{error}</Err>
        <button type="button" className="btn btn-go w-full" disabled={busy || !on.length} onClick={make}>Export {name}</button>
      </footer>
    </dialog>
  );
}

const STEP = "h-9 w-11 cursor-pointer rounded-md bg-white/7 text-sm font-semibold tabular-nums transition-colors hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-35";
