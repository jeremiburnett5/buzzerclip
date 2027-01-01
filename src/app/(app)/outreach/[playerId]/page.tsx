import Link from "next/link";
import { notFound } from "next/navigation";
import { OutreachBoard } from "@/components/outreach";
import { SampleNote } from "@/components/account";
import { view } from "@/lib/access";
import { unlimited } from "@/lib/plans";
import { all, one } from "@/lib/db";
import { inches, fitList, matchPrograms, mixDivisions, positionCode } from "@/lib/match";
import { MatchApprove } from "@/components/match-approve";
import { mayWrite } from "@/lib/send";
import type { Outreach, Player, Program } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "College matches" };

export default async function OutreachPage({ params }: PageProps<"/outreach/[playerId]">) {
  const { playerId } = await params, { user, sample } = await view("player", playerId, `/outreach/${playerId}`), open = unlimited(user);
  const p = one<Player>("SELECT * FROM players WHERE id=?", playerId);
  if (!p) notFound();
  const reel = one("SELECT id FROM reels WHERE player_id=? AND kind='coach' AND status='ready'", playerId);
  const missing = [!inches(p.height) && "height", !positionCode(p.position) && "position", p.gpa == null && "GPA", !p.state && "state"].filter(Boolean);
  // Without a plan that includes them, addresses never leave the server. The page only learns that one exists.
  const matches = mixDivisions(matchPrograms(p, all<Program>("SELECT * FROM programs"))).map((m) => {
    const x = m.program, locked = !open && !!(x.head_coach_email || x.recruiting_coach_email);
    return locked ? { ...m, program: { ...x, head_coach_email: null, recruiting_coach_email: null, locked } } : m;
  });
  return (
    <>
      {sample && <SampleNote />}
      <Link href={`/athlete/${playerId}`} className="text-sm text-dim hover:text-chalk hover:underline">#{p.jersey} {p.name}</Link>
      <h1 className="h1 mt-1">{p.squad === "women" ? "Women's" : "Men's"} college matches</h1>
      <p className="mt-2 max-w-prose font-medium">Coaches recruit the players who hit their inbox first. Send your top 5 matches tonight.</p>
      <p className="mt-1 mb-6 max-w-prose text-dim">Scored out of 100 on size for the position, region and GPA. The list starts with a mix of divisions. It can&apos;t judge skill, so treat it as a place to start.</p>
      {!!missing.length && <p className="panel mb-4 p-4">Add {missing.join(", ")} for better matches. <Link href={`/athlete/${playerId}?details#details`} className="underline">Add recruiting details</Link></p>}
      {!reel && <p className="panel mb-4 p-4">There&apos;s no coach reel yet, so the film link would open an empty page. <Link href={`/studio/${playerId}`} className="underline">Make one first</Link></p>}
      {!sample && <MatchApprove playerId={playerId} list={fitList(matchPrograms(p, all<Program>("SELECT * FROM programs WHERE squad=?", p.squad))).map((m) => ({ id: m.program.id, name: m.program.name, division: m.program.division, conference: m.program.conference, state: m.program.state, score: m.score, why: m.why }))} approved={mayWrite(p)} adult={!!p.adult} parentEmail={p.parent_email} />}
      <OutreachBoard playerId={playerId} ok={sample || mayWrite(p)} matches={matches} initial={all<Outreach>("SELECT o.* FROM outreach o JOIN programs x ON x.id=o.program_id WHERE o.player_id=? AND x.squad=?", playerId, p.squad)} />
    </>
  );
}
