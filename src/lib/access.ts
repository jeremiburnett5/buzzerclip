import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentUser, type User } from "./auth";
import { one } from "./db";
import { demo } from "./env";
import { fail } from "./http";

/** The made-up team anyone may look at and nobody may change. */
export const SAMPLE = "demo-team";

// A team has one owner. Players, games, plays, reels and emails all belong to whoever owns their team.
const TEAM = {
  team: "SELECT id, userId FROM teams WHERE id=?",
  player: "SELECT t.id, t.userId FROM teams t JOIN players p ON p.team_id=t.id WHERE p.id=?",
  game: "SELECT t.id, t.userId FROM teams t JOIN games g ON g.team_id=t.id WHERE g.id=?",
  tag: "SELECT t.id, t.userId FROM teams t JOIN games g ON g.team_id=t.id JOIN tags x ON x.game_id=g.id WHERE x.id=?",
  reel: "SELECT t.id, t.userId FROM teams t JOIN players p ON p.team_id=t.id JOIN reels r ON r.player_id=p.id WHERE r.id=?",
  outreach: "SELECT t.id, t.userId FROM teams t JOIN players p ON p.team_id=t.id JOIN outreach o ON o.player_id=p.id WHERE o.id=?",
  candidate: "SELECT t.id, t.userId FROM teams t JOIN games g ON g.team_id=t.id JOIN ai_candidates c ON c.game_id=g.id WHERE c.id=?",
  // Scouting belongs to the coach, not to a team.
  opponent: "SELECT id, userId FROM opponents WHERE id=?",
  scout: "SELECT o.id, o.userId FROM opponents o JOIN scout_clips c ON c.opponent_id=o.id WHERE c.id=?",
  album: "SELECT o.id, o.userId FROM opponents o JOIN albums a ON a.opponent_id=o.id WHERE a.id=?",
  export: "SELECT o.id, o.userId FROM opponents o JOIN album_exports e ON e.opponent_id=o.id WHERE e.id=?",
};
type Kind = keyof typeof TEAM;

async function look(kind: Kind, id: string) {
  const user = await currentUser(), team = one<{ id: string; userId: string | null }>(TEAM[kind], id);
  return { user, mine: !!user && team?.userId === user.id, sample: team?.id === SAMPLE };
}

const VIEW_ONLY = "This is a view-only demo, so nothing can be added or changed.";
const SIGN_IN = "Create a free account to do this with your own film.";

/** For API routes: the refusal to send back, or null when the signed-in person may go ahead. */
export async function deny(kind: Kind, id: string, how: "read" | "write" = "write") {
  if (how === "write" && demo()) return fail(VIEW_ONLY, 403);
  const { user, mine, sample } = await look(kind, id);
  if (mine || (sample && how === "read")) return null;
  if (!user) return fail(SIGN_IN, 401, "signin");
  return sample ? fail("This is the sample team, so it can't be changed. Add your own player to do this.", 403, "sample") : fail("Not found.", 404);
}

/** For API routes that make something new: who is asking, or the refusal to send back. */
export async function member(): Promise<User | Response> {
  if (demo()) return fail(VIEW_ONLY, 403);
  return (await currentUser()) ?? fail(SIGN_IN, 401, "signin");
}

const signIn = (path: string): never => redirect(`/login?next=${encodeURIComponent(path)}`);

/** For pages about one thing. Sends strangers to sign in, and answers "not found" for other people's. */
export async function view(kind: Kind, id: string, path: string, how: "read" | "write" = "read") {
  const { user, mine, sample } = await look(kind, id);
  if (!mine && !(sample && how === "read")) { if (!user && !demo()) signIn(path); notFound(); }
  return { user, sample: !mine && !demo() };
}

/** For pages that list things: a condition on `teams t` and its value. The demo lists the sample team. */
export async function listing(path: string): Promise<{ user: User | null; where: string; owner: string }> {
  const user = await currentUser();
  if (user) return { user, where: "t.userId=?", owner: user.id };
  if (!demo()) signIn(path);
  return { user, where: "t.id=?", owner: SAMPLE };
}
