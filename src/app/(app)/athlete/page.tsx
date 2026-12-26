import Link from "next/link";
import { AthleteForm } from "@/components/athlete-form";
import { redirect } from "next/navigation";
import { listing } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { demo } from "@/lib/env";
import { authUrl } from "@/lib/plans";
import type { Player } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Athletes" };

export default async function AthletePicker({ searchParams }: PageProps<"/athlete">) {
  const q = await searchParams, { code } = q, fresh = "new" in q;
  // Someone who came to start a reel most likely has no account yet.
  if (fresh && !demo() && !(await currentUser())) redirect(authUrl("signup", { role: "player", next: "/athlete?new", code: typeof code === "string" ? code.slice(0, 20) : undefined }));
  const { where, owner } = await listing("/athlete");
  const players = all<Player & { team: string; plays: number }>(`SELECT p.*, t.name team, (SELECT count(*) FROM tags WHERE player_id=p.id) plays
    FROM players p JOIN teams t ON t.id=p.team_id WHERE ${where} AND t.sport='Basketball' ORDER BY p.name`, owner);
  if (fresh || !players.length) return (
    <div className="mx-auto max-w-2xl">
      <AthleteForm code={typeof code === "string" ? code.slice(0, 20) : ""} />
      {!!players.length && <p className="mt-5 text-sm text-dim">Already set up? <Link href="/athlete" className="text-chalk underline">Pick your player</Link></p>}
    </div>
  );
  return (<>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="h1">Athletes</h1><Link href="/athlete?new" className="btn btn-go">Add a player</Link></div>
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{players.map((p) => <li key={p.id}><Link href={`/athlete/${p.id}`} className="panel flex items-center gap-4 p-4 transition-colors hover:bg-raise">
      <span className="num w-9 text-xl text-dim">{p.jersey}</span><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-sm text-dim">{p.team}</span></span>
      <span className="text-sm text-dim tabular-nums">{p.plays} {p.plays === 1 ? "play" : "plays"}</span></Link></li>)}</ul>
  </>);
}
