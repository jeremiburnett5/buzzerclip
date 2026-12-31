import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton, GameForm, TeamEdit } from "@/components/forms";
import { Roster } from "@/components/roster";
import { aiEnabled } from "@/lib/ai";
import { finding } from "@/lib/autoclip";
import { SampleNote } from "@/components/account";
import { view } from "@/lib/access";
import { all, one } from "@/lib/db";
import { hasTool, YTDLP } from "@/lib/ffmpeg";
import { opponentsOf } from "@/lib/target";
import { clock, type Game, type Player, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS = { waiting: "Waiting for video", processing: "Processing", failed: "Needs attention", recording: "Recording not finished", ready: "" };

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const { id } = await params, { sample, user } = await view("team", id, `/teams/${id}`);
  const team = one<Team>("SELECT * FROM teams WHERE id=?", id);
  if (!team) notFound();
  const players = all<Player & { plays: number }>(
    "SELECT p.*, (SELECT count(*) FROM tags WHERE player_id=p.id) plays FROM players p WHERE team_id=? ORDER BY CAST(jersey AS INTEGER)", id);
  const games = all<Game & { plays: number }>(
    "SELECT g.*, (SELECT count(*) FROM tags WHERE game_id=g.id) plays FROM games g WHERE team_id=? ORDER BY created_at DESC", id);
  return (
    <>
      {sample && <SampleNote />}
      <h1 className="h1 break-words">{team.name}</h1>
      <div className="mt-2 mb-8 grid justify-items-start gap-4"><p className="text-dim">{[team.sport, team.season].filter(Boolean).join(", ")}</p>
        {!sample && <div className="flex w-full flex-wrap items-start gap-2"><TeamEdit id={id} name={team.name} season={team.season} />
          <DeleteButton url={`/api/teams/${id}`} to="/dashboard?role=coach" label="Delete Team"
            what={[`${players.length} ${players.length === 1 ? "player" : "players"}`, `${games.length} ${games.length === 1 ? "game" : "games"}`, "every reel"].join(", ")} /></div>}</div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 grid-cols-1 gap-6">
          <section>
            <h2 className="h2 mb-4">Games</h2>
            {!games.length && <p className="text-dim">No games yet. Upload one, paste a link or record from the sideline.</p>}
            <ul className="grid gap-4 sm:grid-cols-2">
              {games.map((g) => (
                <li key={g.id}><Link href={`/games/${g.id}`} className="panel block overflow-hidden transition-colors hover:bg-raise">
                  <div className="aspect-video bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {g.status === "ready" && <img src={`/media/game/${g.id}?poster`} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="p-4"><span className="block truncate font-semibold">{g.title}</span>
                    <span className="text-sm text-dim">{STATUS[g.status] || [g.game_date, clock(g.duration), `${g.plays} plays`].filter(Boolean).join(", ")}</span></div>
                </Link></li>
              ))}
            </ul>
          </section>
          <Roster teamId={id} locked={sample} hoops={team.sport === "Basketball"} players={players} reads={aiEnabled()} />
        </div>
        {!sample && <GameForm teamId={id} finder={{ auto: finding(team.sport, user), opponents: user && opponentsOf(user.id) }} ytdlp={await hasTool(YTDLP, "--version")} />}
      </div>
    </>
  );
}
