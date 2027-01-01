import Link from "next/link";
import { notFound } from "next/navigation";
import { RecruitingForm } from "@/components/athlete-form";
import { GameForm } from "@/components/forms";
import { SampleNote } from "@/components/account";
import { PageSwitch } from "@/components/page-switch";
import { everPaid } from "@/lib/billing";
import { view } from "@/lib/access";
import { finding } from "@/lib/autoclip";
import { all, one } from "@/lib/db";
import { hasTool, YTDLP } from "@/lib/ffmpeg";
import { clock, type Game, type Player, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AthletePage({ params, searchParams }: PageProps<"/athlete/[id]">) {
  const { id } = await params, { sample, user } = await view("player", id, `/athlete/${id}`);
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
    { href: `/p/${p.slug}?owner=1`, title: "Recruiting page", text: p.hidden_at ? "Off. Only you can see it" : "What coaches see" },
  ];
  const alone = one<{ n: number }>("SELECT count(*) n FROM players WHERE team_id=?", team.id)!.n === 1;
  const missing = !p.height || !p.position || p.gpa == null || !p.state;
  return (
    <>
      {sample && <SampleNote />}
      <div className="mb-6 flex items-center gap-4"><span className="num grid size-14 shrink-0 place-items-center rounded-lg bg-accent text-2xl text-[#0a0a0a]">{p.jersey}</span>
        <div className="min-w-0"><h1 className="h1 break-words">{p.name}</h1><p className="text-dim tabular-nums">{facts.join(" · ") || team.name}</p></div></div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-6">
          <ul className="grid gap-3 sm:grid-cols-3">{next.map((n) => <li key={n.href}><Link href={n.href} className="panel block h-full p-4 transition-colors hover:bg-raise"><span className="block font-semibold">{n.title}</span><span className="mt-0.5 block text-sm text-dim">{n.text}</span></Link></li>)}</ul>
          <section><h2 className="h2 mb-3">Games</h2>
            {!games.length && <p className="max-w-prose text-dim">Add a game to start. The film room opens with #{p.jersey} already picked, so you only tap the plays.</p>}
            <ul className="grid gap-2">{games.map((g) => <li key={g.id}><Link href={`/games/${g.id}?player=${id}`} className="panel flex items-center justify-between gap-4 p-4 hover:bg-raise">
              <span className="min-w-0"><span className="block truncate font-semibold">{g.title}</span><span className="text-sm text-dim tabular-nums">{g.status === "ready" ? `${clock(g.duration)}, ${g.plays} ${g.plays === 1 ? "play" : "plays"} for #${p.jersey}` : "Not ready yet"}</span></span>
              <span className="shrink-0 font-semibold">Tag and cut</span></Link></li>)}</ul></section>
          {user && !sample && <PageSwitch id={id} on={!p.hidden_at} paid={everPaid(user.id)} />}
          {team.sport === "Basketball" && !sample && <details id="details" className="panel" open={"details" in (await searchParams)}>
            <summary className="cursor-pointer p-5 hover:text-accent-hi"><span className="font-semibold">{missing ? "Add recruiting details for college matches" : "Edit recruiting details"}</span></summary>
            <div className="px-5 pb-5"><RecruitingForm id={id} player={p} team={alone ? team.name : undefined} /></div></details>}
        </div>
        {!sample && <GameForm teamId={team.id} player={id} jersey={p.jersey} finder={{ auto: finding(team.sport, user), opponents: null }} ytdlp={await hasTool(YTDLP, "--version")} />}
      </div>
    </>
  );
}
