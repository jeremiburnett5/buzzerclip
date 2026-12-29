import { points, SHOTS, type ScoutLabel } from "./sports";
import type { ScoutClip } from "./types";

// Sorting scouting clips into albums. Used by the pages, so a correction shows up at once.

/** The albums every opponent has. "top" is a list of players rather than clips. */
export const AUTO = [
  { id: "top", name: "Top players", label: null },
  { id: "scoring", name: "How they score", label: "scoring" },
  { id: "turnover", name: "Turnovers", label: "turnover" },
  { id: "fastbreak", name: "Fast breaks", label: "fastbreak" },
  { id: "allowed", name: "Points allowed", label: "allowed" },
  { id: "freethrow", name: "Free throws", label: "freethrow" },
] as const satisfies readonly { id: string; name: string; label: ScoutLabel | null }[];

type Seen = Pick<ScoutClip, "labels" | "jersey" | "shot">;
const byNumber = (a: string, b: string) => Number(a) - Number(b) || a.localeCompare(b);

/** Jerseys by estimated points from the baskets found, with the shots each one made, and how many baskets have no jersey. */
export function topPlayers(clips: Seen[]) {
  const seen = new Map<string, { jersey: string; points: number; clips: number; shots: Record<string, number> }>();
  let unknown = 0;
  for (const c of clips) {
    const basket = c.labels.includes("scoring");
    if (!c.jersey) { if (basket) unknown++; continue; }
    const p = seen.get(c.jersey) ?? { jersey: c.jersey, points: 0, clips: 0, shots: Object.fromEntries(SHOTS.map(([id]) => [id, 0])) };
    p.clips++;
    if (basket) { p.points += points(c.shot); p.shots[SHOTS.some(([id]) => id === c.shot) ? c.shot : "unknown"]++; }
    seen.set(c.jersey, p);
  }
  return { players: [...seen.values()].sort((a, b) => b.points - a.points || b.clips - a.clips || byNumber(a.jersey, b.jersey)), unknown };
}
