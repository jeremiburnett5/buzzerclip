import Link from "next/link";
import { TeamForm } from "@/components/forms";
import { RosterImport } from "@/components/roster-import";
import { UploadGame, type Target } from "@/components/upload-game";
import { aiEnabled } from "@/lib/ai";
import { finding } from "@/lib/autoclip";
import { listing, SAMPLE } from "@/lib/access";
import { all, one } from "@/lib/db";
import { hasTool, YTDLP } from "@/lib/ffmpeg";
import { opponentsOf } from "@/lib/target";
import { clock, type Game, type Player, type Reel, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const STATUS = { waiting: "Waiting for video", processing: "Getting the video ready", failed: "Needs attention", recording: "Recording not finished", ready: "" };
const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { role } = await searchParams, { user, where, owner } = await listing(role === "coach" ? "/dashboard?role=coach" : "/dashboard");
  const coach = role ? role === "coach" : user?.role === "coach";
  const teams = all<Team & { players: number; games: number }>(`SELECT t.*, (SELECT count(*) FROM players WHERE team_id=t.id) players,
    (SELECT count(*) FROM games WHERE team_id=t.id) games FROM teams t WHERE ${where} ORDER BY created_at DESC`, owner);
  const players = all<Player & { team: string; sport: string; plays: number }>(`SELECT p.*, t.name team, t.sport, (SELECT count(*) FROM tags WHERE player_id=p.id) plays
    FROM players p JOIN teams t ON t.id=p.team_id WHERE ${where} ${coach ? "" : "AND t.sport='Basketball'"} ORDER BY plays DESC, p.name`, owner);
  const games = all<Game & { team: string; plays: number }>(`SELECT g.*, t.name team, (SELECT count(*) FROM tags WHERE game_id=g.id) plays
    FROM games g JOIN teams t ON t.id=g.team_id WHERE ${where} ORDER BY g.created_at DESC LIMIT 6`, owner);
  const reels = all<Reel & { name: string }>(`SELECT r.*, p.name FROM reels r JOIN players p ON p.id=r.player_id JOIN teams t ON t.id=p.team_id WHERE ${where} AND r.status='ready' ORDER BY r.created_at DESC, r.rowid DESC LIMIT 4`, owner);
  const sample = !games.length && one<{ id: string }>("SELECT id FROM games WHERE team_id=? AND status='ready' ORDER BY created_at DESC", SAMPLE);
  const targets: Target[] = coach ? teams.map((t) => ({ team: t.id, auto: finding(t.sport, user), label: [t.name, t.season].filter(Boolean).join(", ") }))
    : [...players].sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ team: p.team_id, player: p.id, jersey: p.jersey, auto: finding(p.sport, user), label: `#${p.jersey} ${p.name}` }));
  const ytdlp = await hasTool(YTDLP, "--version");
  return (<>
    <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div><h1 className="h1">{coach ? "Your teams" : "Your film"}</h1>
        <p className="mt-1 text-dim">{coach ? "Upload game film or import your roster to start tagging plays." : "Upload a game, tap the plays and send the reel."}</p></div>
      <div className="flex flex-wrap items-center gap-3">
        <UploadGame player={!coach} targets={targets} ytdlp={ytdlp} opponents={coach && user ? opponentsOf(user.id) : null} />
        {coach && <RosterImport reads={aiEnabled()} teams={teams.map((t) => ({ id: t.id, name: [t.name, t.season].filter(Boolean).join(", "), jerseys: players.filter((p) => p.team_id === t.id).map((p) => p.jersey) }))} />}
      </div>
    </div>
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid min-w-0 gap-8">
        {coach && !!teams.length && <section aria-label="Teams"><ul className="grid gap-3 sm:grid-cols-2">{teams.map((t) => <li key={t.id}>
          <Link href={`/teams/${t.id}`} className="panel block h-full p-4 transition-colors hover:bg-raise"><span className="block font-semibold break-words">{t.name}</span>
            <span className="mt-1 block text-sm text-dim">{[t.season, count(t.players, "player"), count(t.games, "game")].filter(Boolean).join(" · ")}</span></Link></li>)}</ul></section>}

        <section><h2 className="h2 mb-3">Games</h2>
          {!games.length && <p className="panel p-5 text-dim">{coach && !teams.length ? "Create a team or import a roster first. Then upload a game." : "No games yet. Upload one to open the film room."}{sample && <> <Link href={`/games/${sample.id}`} className="text-chalk underline">Look around a sample game</Link></>}</p>}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{games.map((g) => <li key={g.id}><Link href={`/games/${g.id}`} className="panel block overflow-hidden transition-colors hover:bg-raise">
            <div className="aspect-video bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {g.status === "ready" && <img src={`/media/game/${g.id}?poster`} alt="" className="h-full w-full object-cover" />}</div>
            <div className="p-4"><span className="block truncate font-semibold">{g.title}</span>
              <span className="mt-0.5 block text-sm text-dim tabular-nums">{STATUS[g.status] || [g.team, clock(g.duration), count(g.plays, "play")].join(" · ")}</span></div></Link></li>)}</ul></section>

        {!!reels.length && <section><h2 className="h2 mb-3">Reels</h2>
          <ul className="grid gap-3 sm:grid-cols-2">{reels.map((r) => <li key={r.id}><Link href={`/studio/${r.player_id}`} className="panel flex items-center gap-4 p-3 transition-colors hover:bg-raise">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/media/reel/${r.id}?poster`} alt="" className="aspect-video h-16 shrink-0 rounded bg-black object-cover" />
            <span className="min-w-0"><span className="block truncate font-semibold">{r.name}</span>
              <span className="block text-sm text-dim tabular-nums">{r.kind === "coach" ? "16:9 coach reel" : "9:16 social reel"} · {clock(r.duration)}</span></span></Link></li>)}</ul></section>}
      </div>
      <div className="grid min-w-0 gap-6">
        {coach && <TeamForm quiet={!!teams.length} />}
        {(!coach || !!players.length) && <section className="panel">
          <div className="flex items-center justify-between gap-3 p-4"><h2 className="h2">Players</h2>{!coach && <Link href="/athlete?new" className="btn btn-sm">Add a player</Link>}</div>
          {players.length ? <PlayerList players={players} /> : <p className="px-4 pb-4 text-dim">Add a name, a jersey number and a game to start.</p>}</section>}
      </div>
    </div>
  </>);
}

function PlayerList({ players }: { players: (Player & { plays: number })[] }) {
  return <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto border-t border-line">{players.map((p) => <li key={p.id}><Link href={`/athlete/${p.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-raise">
    <span className="num w-8 text-dim">{p.jersey}</span><span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
    <span className="text-sm text-dim tabular-nums">{count(p.plays, "play")}</span></Link></li>)}</ul>;
}
