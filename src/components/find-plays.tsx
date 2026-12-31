"use client";
import Link from "next/link";
import { api } from "@/lib/client";
import { NO_BOARD, type Game } from "@/lib/types";
import { ClipFields, readAim, type Finder } from "./clip-fields";
import { Err, useSubmit } from "./forms";

/** `blocked` says why this game can't be searched, when that isn't something the form can fix. `cost` is only filled in while developing. */
export type Find = Finder & { blocked: string | null; jersey: string; cost?: string };

/** The start button in the Film Room, with who to look for. */
export function FindPlays({ game, find, player, onStart }: { game: Game; find: Find; player: boolean; onStart: () => void }) {
  const { busy, error, go } = useSubmit(), failed = game.ai_status === "failed";
  if (game.ai_status === "running" || game.ai_status === "done") return null;
  if (find.blocked) return <div className="border-t border-line p-4 text-sm text-dim">{find.blocked}</div>;
  return (
    <details className="border-t border-line text-sm" open={failed || undefined}>
      <summary className="cursor-pointer p-4 font-semibold hover:text-accent-hi">Find plays automatically</summary>
      <form className="grid gap-3 px-4 pb-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => { await api(`/api/games/${game.id}/detect`, "POST", readAim(f)); onStart(); }); }}>
        {game.ai_message && <p role="status">{game.ai_message}</p>}
        {!failed && <ClipFields finder={find} aim={{ ...game, target_jersey: game.target_jersey || find.jersey }} player={player} />}
        <Err>{error}</Err>
        <button className="btn btn-go" disabled={busy}>{failed ? "Try Again" : "Find Plays"}</button>
      </form>
    </details>
  );
}

/** A line above the film while plays are being found, and the way to them after. */
export function FindStatus({ game, find, query }: { game: Game; find: Find; query: string }) {
  if (game.ai_status !== "running" && game.ai_status !== "done") return null;
  const done = game.ai_status === "done", scouting = game.clip_mode === "scout";
  if (done && game.ai_message === NO_BOARD) return (
    <div className="panel mb-4 grid gap-1 px-4 py-3 text-sm">
      <p role="status">{NO_BOARD}</p>
      <p className="text-xs text-dim">You can also tag plays by hand.</p>
    </div>
  );
  return (
    <div className="panel mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm" >
      <p className="min-w-0 flex-1 basis-60 tabular-nums" role="status">{game.ai_message}{!done && <span className="text-dim"> You can close this page. This keeps going.</span>}{find.cost && <span className="text-dim"> {find.cost}</span>}</p>
      {done && (scouting ? game.opponent_id && <Link href={`/scouting/${game.opponent_id}`} className="btn btn-go btn-sm">Open Albums</Link> : <Link href={`/games/${game.id}/review${query}`} className="btn btn-go btn-sm">Review Plays</Link>)}
    </div>
  );
}
