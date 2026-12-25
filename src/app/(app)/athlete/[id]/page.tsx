import Link from "next/link";
import { notFound } from "next/navigation";
import { GameForm } from "@/components/forms";
import { all, one } from "@/lib/db";
import { hasTool, YTDLP } from "@/lib/ffmpeg";
import { clock, type Game, type Player, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AthletePage({ params }: PageProps<"/athlete/[id]">) {
  const { id } = await params;
  const p = one<Player>("SELECT * FROM players WHERE id=?", id);
  if (!p) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
  const games = all<Game & { plays: number }>("SELECT g.*, (SELECT count(*) FROM tags WHERE game_id=g.id AND player_id=?) plays FROM games g WHERE team_id=? ORDER BY created_at DESC", id, team.id);
  const reels = one<{ n: number }>("SELECT count(*) n FROM reels WHERE player_id=? AND status='ready'", id)!.n;
  const sent = one<{ n: number }>("SELECT count(*) n FROM outreach WHERE player_id=? AND status<>'Matched'", id)!.n;
  const facts = [p.position, p.height, p.grad_year && `Class of ${p.grad_year}`, p.gpa != null && `${p.gpa.toFixed(2)} GPA`, [p.city, p.state].filter(Boolean).join(", ")].filter(Boolean);
  const next = [
    { href: `/studio/${id}`, title: "Reels", text: reels ? `${reels} ready to send` : "Cut a coach reel and a social reel" },
    { href: `/outreach/${id}`, title: "Colleges", text: sent ? `${sent} ${sent === 1 ? "coach" : "coaches"} contacted` : "See which programs fit" },
    { href: `/p/${p.slug}?preview=1`, title: "Recruiting page", text: "What coaches see" },
  ];
  return (
    <>
      <div className="mb-8 flex items-center gap-5"><span className="num text-7xl leading-none text-accent">{p.jersey}</span>
        <div className="min-w-0"><h1 className="h1 break-words">{p.name}</h1><p className="mt-2 text-dim tabular-nums">{facts.join(", ")}</p></div></div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-6">
          <ul className="grid gap-3 sm:grid-cols-3">{next.map((n) => <li key={n.href}><Link href={n.href} className="panel block h-full p-5 hover:border-dim"><span className="h2 block">{n.title}</span><span className="mt-2 block text-dim">{n.text}</span></Link></li>)}</ul>
          <section><h2 className="h2 mb-4">Games</h2>
            {!games.length && <p className="max-w-prose text-dim">Add a game to start. The film room opens with #{p.jersey} already picked, so you only tap the plays.</p>}
            <ul className="grid gap-2">{games.map((g) => <li key={g.id}><Link href={`/games/${g.id}?player=${id}`} className="panel flex items-center justify-between gap-4 p-4 hover:border-dim">
              <span className="min-w-0"><span className="block truncate font-semibold">{g.title}</span><span className="text-sm text-dim tabular-nums">{g.status === "ready" ? `${clock(g.duration)}, ${g.plays} ${g.plays === 1 ? "play" : "plays"} for #${p.jersey}` : "Not ready yet"}</span></span>
              <span className="shrink-0 font-semibold">Tag and cut</span></Link></li>)}</ul></section>
        </div>
        <GameForm teamId={team.id} player={id} ytdlp={await hasTool(YTDLP, "--version")} />
      </div>
    </>
  );
}
