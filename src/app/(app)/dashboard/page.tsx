import Link from "next/link";
import { TeamForm } from "@/components/forms";
import { all } from "@/lib/db";
import type { Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Film Room" };

export default function Dashboard() {
  const teams = all<Team & { players: number; games: number }>(`SELECT t.*, (SELECT count(*) FROM players WHERE team_id=t.id) players,
    (SELECT count(*) FROM games WHERE team_id=t.id) games FROM teams t ORDER BY created_at DESC`);
  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <h1 className="h1 mb-6">Your teams</h1>
        {!teams.length && <p className="max-w-prose text-lg text-dim">Game film doesn&apos;t get offers sitting on your camera roll. Upload a game and cut your first reel tonight.</p>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {teams.map((t) => (
            <li key={t.id}><Link href={`/teams/${t.id}`} className="panel block p-5 transition-colors hover:bg-raise">
              <span className="h2 block break-words">{t.name}</span>
              <span className="mt-2 block text-dim">{[t.sport, t.season].filter(Boolean).join(", ")}</span>
              <span className="mt-4 block text-sm">{t.players} players, {t.games} games</span>
            </Link></li>
          ))}
        </ul>
      </section>
      <TeamForm />
    </div>
  );
}
