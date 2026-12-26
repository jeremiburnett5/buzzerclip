import Link from "next/link";
import { redirect } from "next/navigation";
import { RoleLinks } from "@/components/role-links";
import { Arrow } from "@/components/icons";
import { RosterImport } from "@/components/roster-import";
import { TeamForm } from "@/components/forms";
import { aiEnabled } from "@/lib/ai";
import { all } from "@/lib/db";
import type { Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Film Room" };

const SIDES = [["/athlete", "Player / Parent", "Build my reel & recruiting page"], ["/dashboard?role=coach", "Coach / Team", "Manage roster & film room"]];

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { role } = await searchParams;
  if (role === "player") redirect("/athlete");
  if (role !== "coach") return (
    <section className="mx-auto max-w-4xl py-10 sm:py-20">
      <h1 className="h1">Who&apos;s using Tapd?</h1>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2">{SIDES.map(([href, title, text]) => <li key={href}>
        <Link href={href} className="flex h-full flex-col rounded-lg border border-white/10 bg-panel p-7 transition-colors hover:border-accent-hi hover:bg-raise sm:p-9">
          <span className="font-display text-4xl leading-none font-bold">{title}</span><span className="mt-3 mb-10 text-lg text-dim">{text}</span>
          <span className="mt-auto text-accent-hi [&_svg]:size-6"><Arrow /></span></Link></li>)}</ul>
    </section>
  );
  const teams = all<Team & { players: number; games: number }>(`SELECT t.*, (SELECT count(*) FROM players WHERE team_id=t.id) players,
    (SELECT count(*) FROM games WHERE team_id=t.id) games FROM teams t ORDER BY created_at DESC`);
  const jerseys = all<{ team_id: string; jersey: string }>("SELECT team_id, jersey FROM players");
  return (<>
    <RoleLinks on="coach" />
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="h1">Your teams</h1>
          <RosterImport reads={aiEnabled()} teams={teams.map((t) => ({ id: t.id, name: [t.name, t.season].filter(Boolean).join(", "), jerseys: jerseys.filter((j) => j.team_id === t.id).map((j) => j.jersey) }))} /></div>
        <p className="mt-3 mb-6 max-w-prose text-lg text-dim">Game film doesn&apos;t get offers sitting on your camera roll. Upload a game and cut your first reel tonight.</p>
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
  </>);
}
