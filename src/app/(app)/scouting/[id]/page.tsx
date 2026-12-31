import { Scouting } from "@/components/scouting";
import { UploadGame } from "@/components/upload-game";
import { view } from "@/lib/access";
import { albumChoices, scoutBook } from "@/lib/albums";
import { finding } from "@/lib/autoclip";
import { all, one } from "@/lib/db";
import { hasTool, YTDLP } from "@/lib/ffmpeg";
import { opponentsOf } from "@/lib/target";
import type { Opponent, Team } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scouting", robots: { index: false, follow: false } };

export default async function OpponentPage({ params }: PageProps<"/scouting/[id]">) {
  const { id } = await params, { user } = await view("opponent", id, `/scouting/${id}`, "write");
  const o = one<Opponent>("SELECT * FROM opponents WHERE id=?", id)!, teams = all<Team>("SELECT * FROM teams WHERE userId=? ORDER BY created_at DESC", user!.id);
  // This opponent goes first, so another of their games needs nothing picked.
  const rivals = opponentsOf(user!.id).sort((a, b) => Number(b.id === id) - Number(a.id === id));
  return <Scouting opponent={{ id, name: o.name, color: o.color }} initial={scoutBook(o)} key={o.name}
    elsewhere={albumChoices(user!.id).filter((a) => a.id !== id && a.url.startsWith("/api/albums/")).map(({ url, name, opponent }) => ({ url, name, opponent }))}
    upload={<UploadGame scout ytdlp={await hasTool(YTDLP, "--version")} opponents={rivals} targets={teams.map((t) => ({ team: t.id, auto: finding(t.sport, user), label: `Saved with ${[t.name, t.season].filter(Boolean).join(", ")}` }))} />} />;
}
