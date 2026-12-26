import { deny, member } from "@/lib/access";
import { all, newId, one, run } from "@/lib/db";
import { draftEmail } from "@/lib/email";
import { fail, str } from "@/lib/http";
import { unlimited } from "@/lib/plans";
import type { Outreach, Player, Program, Team } from "@/lib/types";

/** Starts outreach to a program with a drafted email. Asking again returns the saved one. */
export async function POST(req: Request) {
  const b = await req.json();
  const no = await deny("player", str(b.player_id, 40));
  if (no) return no;
  const user = await member();
  if (user instanceof Response) return user;
  if (!unlimited(user)) return fail(user.plan === "first_game" ? "The First-Game Pass doesn't include college outreach. Go All-Season to write to coaches." : `${user.role === "coach" ? "Pick a team plan" : "Go All-Season"} to write to coaches and see their verified emails.`, 402, "upgrade");
  const p = one<Player>("SELECT * FROM players WHERE id=?", str(b.player_id, 40));
  const program = one<Program>("SELECT * FROM programs WHERE id=?", str(b.program_id, 80));
  if (!p || !program) return fail("Player or program not found.", 404);
  if (program.squad !== p.squad) return fail(`${program.name} here is the ${program.squad}'s team. Check the player's profile.`);
  const get = () => one<Outreach>("SELECT * FROM outreach WHERE player_id=? AND program_id=?", p.id, program.id);
  if (!get()) {
    const id = newId();
    const team = one<Team>("SELECT * FROM teams WHERE id=?", p.team_id)!;
    const top = all<{ type: string }>("SELECT type FROM tags WHERE player_id=? AND type<>'turnover' GROUP BY type ORDER BY count(*) DESC", p.id).map((t) => t.type);
    // The ending tells the view tracker which school opened the page.
    const film = `${req.headers.get("origin") ?? new URL(req.url).origin}/p/${p.slug}?from=${program.id}`;
    const { subject, body } = draftEmail(p, program, team.name, film, top);
    run("INSERT OR IGNORE INTO outreach (id,player_id,program_id,subject,body) VALUES (?,?,?,?,?)", id, p.id, program.id, subject, body);
  }
  return Response.json({ outreach: get() });
}
