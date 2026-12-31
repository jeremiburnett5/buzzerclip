"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Finder } from "./clip-fields";
import { GameForm } from "./forms";

/** `auto` is whether plays can be found by themselves in this team's games. */
export type Target = { team: string; player?: string; jersey?: string; auto: Finder["auto"]; label: string };

/** The main button on the dashboard. It asks whose game it is only when there is more than one answer. */
export function UploadGame({ targets, player, ytdlp, opponents = null, scout }: { targets: Target[]; player?: boolean; ytdlp: boolean; opponents?: Finder["opponents"]; scout?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pick, setPick] = useState(0), to = targets[pick] ?? targets[0];
  if (!to) return player ? <Link href="/athlete?new" className="btn btn-go">Upload a Game</Link> : null;
  return (
    <>
      <button type="button" className="btn btn-go" onClick={() => dialog.current?.showModal()}>{scout ? "Scout a Game" : "Upload a Game"}</button>
      <dialog ref={dialog} aria-label="Upload a game" className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-panel text-chalk backdrop:bg-black/75 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-lg sm:rounded-lg sm:border sm:border-white/10">
        <div className="flex items-end gap-3 px-5 pt-5">
          {targets.length > 1 ? <label className="min-w-0 flex-1"><span className="label">{player ? "Player" : "Team"}</span>
            <select className="field" value={pick} onChange={(e) => setPick(Number(e.target.value))}>{targets.map((t, i) => <option key={t.player ?? t.team} value={i}>{t.label}</option>)}</select></label>
            : <p className="flex-1 self-center font-semibold">{to.label}</p>}
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button></div>
        {player && <p className="px-5 pt-2 text-sm text-dim">Not listed? <Link href="/athlete?new" className="text-chalk underline">Start a new player</Link></p>}
        <GameForm key={to.player ?? to.team} teamId={to.team} player={to.player} jersey={to.jersey} finder={{ auto: to.auto, opponents }} scout={scout} ytdlp={ytdlp} />
      </dialog>
    </>
  );
}
