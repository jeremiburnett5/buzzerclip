"use client";
import Link from "next/link";
import { useState } from "react";
import type { Player } from "@/lib/types";
import { RosterImport } from "./roster-import";
import { DeleteButton, PhotoField, PlayerForm } from "./forms";

export function Roster({ teamId, hoops, players, reads, locked }: { teamId: string; locked?: boolean; hoops: boolean; reads: boolean; players: (Player & { plays: number })[] }) {
  const [edit, setEdit] = useState<string | null>(null);
  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-4"><h2 className="h2">Roster</h2>{!locked && <RosterImport fixed reads={reads} teams={[{ id: teamId, name: "", jerseys: players.map((p) => p.jersey) }]} />}</div>
      {!players.length && <p className="px-5 pb-4 text-dim">Import the whole roster, or add players one at a time below. Jersey numbers become your tagging buttons.</p>}
      <ul className="divide-y divide-line border-y border-line">
        {players.map((p) => (
          <li key={p.id} className="px-5 py-3">
            <div className="flex items-center gap-4">
              <span className="num w-9 text-xl text-dim">{p.jersey}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/studio/${p.id}`} className="block truncate font-semibold hover:underline">{p.name}</Link>
                <p className="truncate text-sm text-dim">{[p.position, p.grad_year && `Class of ${p.grad_year}`, p.height, `${p.plays} ${p.plays === 1 ? "play" : "plays"}`].filter(Boolean).join(", ")}</p>
              </div>
              {!locked && <button className="btn btn-sm" aria-expanded={edit === p.id} onClick={() => setEdit(edit === p.id ? null : p.id)}>Edit</button>}
              <Link href={`/studio/${p.id}`} className="btn btn-sm">Reels</Link>
            </div>
            {edit === p.id && <div className="grid gap-5 py-4"><PhotoField player={p} /><PlayerForm player={p} hoops={hoops} onDone={() => setEdit(null)} />
              <div><DeleteButton url={`/api/players/${p.id}`} what={`${p.name} and their reels`} /></div></div>}
          </li>
        ))}
      </ul>
      {!locked && <div className="p-5"><PlayerForm teamId={teamId} hoops={hoops} /></div>}
    </section>
  );
}
