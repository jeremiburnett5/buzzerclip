import Link from "next/link";
import { notFound } from "next/navigation";
import { Studio } from "@/components/reels";
import { SampleNote } from "@/components/account";
import { view } from "@/lib/access";
import { all, one } from "@/lib/db";
import { pickTop, playerClips } from "@/lib/reels";
import { clock, type Player, type Reel, type Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudioPage({ params }: PageProps<"/studio/[id]">) {
  const { id } = await params, { sample } = await view("player", id, `/studio/${id}`);
  const p = one<Player>("SELECT * FROM players WHERE id=?", id);
  if (!p) notFound();
  const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
  const clips = playerClips(id);
  const ids = (k: "coach" | "social") => pickTop(clips, k).map((c) => c.id);
  const n = one<{ opens: number; watches: number }>("SELECT count(*) opens, coalesce(sum(watched),0) watches FROM views WHERE player_id=?", id)!;
  const views = all<{ id: string; device: string; watched: number; seconds: number; created_at: string }>(
    "SELECT * FROM views WHERE player_id=? ORDER BY created_at DESC, rowid DESC LIMIT 12", id);
  return (
    <>
      {sample && <SampleNote />}
      <Link href={`/teams/${team.id}`} className="text-sm text-dim hover:text-chalk hover:underline">{team.name}</Link>
      <div className="mt-1 mb-8 flex flex-wrap items-end justify-between gap-4"><h1 className="h1 min-w-0 break-words"><span className="text-dim">#{p.jersey}</span> {p.name}</h1>
        <Link href={`/outreach/${id}`} className="btn">Find colleges</Link></div>
      <Studio sample={sample} playerId={id} name={p.name} share={`/p/${p.slug}`} top={{ coach: ids("coach"), social: ids("social") }}
        clips={clips.map(({ file: _f, ...c }) => (void _f, c))} initial={all<Reel>("SELECT * FROM reels WHERE player_id=? ORDER BY created_at DESC", id)} />
      <section className="panel mt-6 max-w-2xl p-5">
        <h2 className="h2">Page views</h2>
        <p className="mt-2 text-dim">Opened {n.opens} {n.opens === 1 ? "time" : "times"}, reel watched {n.watches} {n.watches === 1 ? "time" : "times"}. Previews from here are not counted.</p>
        {!!views.length && <ul className="mt-3 divide-y divide-line">{views.map((v) => <li key={v.id} className="flex justify-between gap-4 py-2 text-sm">
          <time dateTime={`${v.created_at.replace(" ", "T")}Z`}>{new Date(`${v.created_at.replace(" ", "T")}Z`).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>
          <span className="text-dim">{v.device}</span><span>{v.watched ? `Watched ${clock(v.seconds)}` : "Opened only"}</span></li>)}</ul>}
      </section>
    </>
  );
}
