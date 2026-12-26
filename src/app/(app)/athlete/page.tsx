import Link from "next/link";
import { RoleLinks } from "@/components/role-links";
import { AthleteForm } from "@/components/athlete-form";
import { all } from "@/lib/db";
import type { Player } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Athletes" };

export default async function AthletePicker({ searchParams }: PageProps<"/athlete">) {
  const q = await searchParams, { code } = q;
  const players = all<Player & { team: string; plays: number }>(`SELECT p.*, t.name team, (SELECT count(*) FROM tags WHERE player_id=p.id) plays
    FROM players p JOIN teams t ON t.id=p.team_id WHERE t.sport='Basketball' ORDER BY p.name`);
  return (<>
    <RoleLinks on="player" />
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section>
        <h1 className="h1">Get your film in front of coaches</h1>
        <p className="mt-3 mb-8 max-w-prose text-lg text-dim">Set up the player once. Then add a game, cut both reels and see which colleges fit.</p>
        <AthleteForm code={typeof code === "string" ? code.slice(0, 20) : ""} focus={"new" in q} />
      </section>
      <section className="panel">
        <h2 className="h2 p-5">Pick a player</h2>
        {!players.length && <p className="px-5 pb-5 text-dim">Profiles you create show up here.</p>}
        <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto">{players.map((p) => <li key={p.id}><Link href={`/athlete/${p.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-raise">
          <span className="num w-8 text-2xl text-accent-hi">{p.jersey}</span><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-sm text-dim">{p.team}</span></span>
          <span className="text-sm text-dim tabular-nums">{p.plays} {p.plays === 1 ? "play" : "plays"}</span></Link></li>)}</ul>
      </section>
    </div>
  </>);
}
