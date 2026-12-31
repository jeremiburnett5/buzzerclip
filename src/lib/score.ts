import type { Board, Change } from "./board";

// Lines up what the scoreboard did with the plays the AI saw. Plain arithmetic, no pictures and no requests.

export type Side = "ours" | "theirs";
/** A score change with its team worked out. "ours" is the team being clipped. */
export type Known = { side: Side; points: number; from: number; to: number };
export type Matched = { hit: Map<number, Known>; vague: Set<number>; missed: Known[]; none: Set<number> };

/** An operator who adds points one at a time, or fixes a 2 to a 3, makes one basket look like several. Free throws are further apart than that. */
export function joined(changes: Change[]): Change[] {
  const out: Change[] = [];
  for (const c of changes) {
    const last = out.findLast((x) => x.side === c.side);
    if (last && c.to - last.to <= 6 && last.points + c.points <= 3) { last.points += c.points; last.to = c.to; } else out.push({ ...c });
  }
  return out;
}
/** After a gap, 2 points could also be two free throws. */
const clear = (c: Change) => c.points <= 3 && c.to - c.from <= (c.points === 1 ? 25 : 12);

/** Pairs plays with score changes. A score goes up at the play or some seconds later. Null when nothing says which side of the board is whose. */
export function match(plays: { t: number; side: Side }[], board: Board, duration: number): Matched | null {
  const changes = joined(board.changes);
  const pairs = (ours: 0 | 1 | null) => {
    const all = plays.flatMap((p, i) => changes.flatMap((c, k) => {
      // The first look sometimes has the wrong team, but then the score has to follow closely.
      const other = ours !== null && (c.side === ours) !== (p.side === "ours");
      if (p.t < c.from - (other ? 8 : 15) || p.t > c.to + 3) return [];
      return [{ i, k, off: Math.abs(p.t - c.from + 1) + (other ? 6 : 0) }];
    })).sort((a, b) => a.off - b.off), i = new Set<number>(), k = new Set<number>();
    return all.filter((x) => !i.has(x.i) && !k.has(x.k) && (i.add(x.i), k.add(x.k), true));
  };
  const votes = [0, 0];
  for (const { i, k, off } of pairs(null)) if (off <= 10) votes[plays[i].side === "ours" ? changes[k].side : 1 - changes[k].side]++;
  const top = Math.max(...votes), ours = votes[0] >= votes[1] ? 0 : 1;
  if (top < 3 || top < (votes[0] + votes[1]) * 0.75) return null;
  const known = (c: Change): Known => ({ side: c.side === ours ? "ours" : "theirs", points: c.points, from: c.from, to: c.to });
  const got = pairs(ours), hit = new Map<number, Known>(), vague = new Set<number>(), used = new Set(got.map((x) => x.k)), paired = new Set(got.map((x) => x.i));
  for (const { i, k } of got) if (clear(changes[k])) hit.set(i, known(changes[k])); else vague.add(i);
  // Every point shows up as a change, even one scored while the board was out of view. So if the score was read before and after, and each change in between
  // belongs to another play, nothing was scored here.
  const first = board.readings[0]?.t ?? Infinity, last = board.readings.at(-1)?.t ?? 0;
  const none = new Set(plays.flatMap((p, i) => (!paired.has(i) && first <= p.t - 2 && last >= Math.min(p.t + 20, duration - 5) && changes.every((c, k) => c.to < p.t - 2 || c.from > p.t + 20 || (used.has(k) && clear(c))) ? [i] : [])));
  return { hit, vague, none, missed: changes.filter((c, k) => !used.has(k) && clear(c)).map(known) };
}
