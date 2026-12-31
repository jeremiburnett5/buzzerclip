import Link from "next/link";
import { redirect } from "next/navigation";
import { OpponentForm } from "@/components/opponent-form";
import { UploadGame } from "@/components/upload-game";
import { listing } from "@/lib/access";
import { finding } from "@/lib/autoclip";
import { all } from "@/lib/db";
import { hasTool, YTDLP } from "@/lib/ffmpeg";
import { opponentsOf } from "@/lib/target";
import type { Opponent, Team } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scouting" };

export default async function ScoutingPage() {
  const { user } = await listing("/scouting");
  if (!user) redirect("/dashboard?role=coach");
  const teams = all<Team>("SELECT * FROM teams WHERE userId=? ORDER BY created_at DESC", user.id);
  const list = all<Opponent & { games: number; clips: number; busy: number }>(`SELECT o.*, (SELECT count(*) FROM games WHERE opponent_id=o.id) games, (SELECT count(*) FROM scout_clips WHERE opponent_id=o.id AND hidden=0) clips,
    (SELECT count(*) FROM games WHERE opponent_id=o.id AND (status='processing' OR ai_status='running')) busy FROM opponents o WHERE userId=? ORDER BY created_at DESC, rowid DESC`, user.id);
  const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
  return (<>
    <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div><h1 className="h1">Scouting</h1><p className="mt-1 text-dim">Sort another team&apos;s film into albums. Only you can see them.</p></div>
      <UploadGame scout ytdlp={await hasTool(YTDLP, "--version")} opponents={opponentsOf(user.id)} targets={teams.map((t) => ({ team: t.id, auto: finding(t.sport, user), label: `Saved with ${[t.name, t.season].filter(Boolean).join(", ")}` }))} />
    </div>
    {!teams.length && <p className="panel mb-6 p-5 text-dim">Game film is saved with one of your teams. <Link href="/dashboard?role=coach" className="text-chalk underline">Create your team</Link> first. It doesn&apos;t need a roster.</p>}
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      {list.length ? <ul className="grid gap-3 sm:grid-cols-2">{list.map((o) => <li key={o.id}><Link href={`/scouting/${o.id}`} className="panel block h-full p-4 transition-colors hover:bg-raise">
        <span className="block font-semibold break-words">{o.name}</span><span className="mt-1 block text-sm text-dim">{[o.color, count(o.games, "game"), o.busy ? "Finding plays" : count(o.clips, "clip")].filter(Boolean).join(" · ")}</span></Link></li>)}</ul>
        : <p className="panel p-5 text-dim">No opponents yet. Upload one of their games, or add a team here and send tagged plays to it from the Film Room.</p>}
      <OpponentForm />
    </div>
  </>);
}
