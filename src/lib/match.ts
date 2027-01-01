import { contactOf } from "./contact";
import { isHbcu, regionOf, TIERS, type Division, type Region, type Tier } from "./programs";
import type { Player, Program } from "./types";

/** Typical D1 height in inches by position. Rough estimates for ranking. */
const TYPICAL: Record<Player["squad"], Record<string, number>> = {
  men: { PG: 74, SG: 77, SF: 79, PF: 80, C: 82 }, women: { PG: 67, SG: 70, SF: 72, PF: 74, C: 76 },
};
const ALIAS: Record<string, string> = { guard: "SG", "point guard": "PG", "shooting guard": "SG", forward: "SF", "small forward": "SF", "power forward": "PF", center: "C", centre: "C" };
/** How far below the D1 height each level usually recruits, and the most points level can earn. D1 tops out a little lower because spots are scarce. */
const LEVEL: Record<Division, { drop: number; max: number }> = {
  D1: { drop: 0, max: 42 }, D2: { drop: 1.5, max: 45 }, NAIA: { drop: 2, max: 45 }, D3: { drop: 2.5, max: 45 }, JUCO: { drop: 2, max: 43 },
};
const NEXT_DOOR: Record<Region, Region[]> = {
  Northeast: ["Southeast", "Midwest"], Southeast: ["Northeast", "Southwest", "Midwest"], Midwest: ["Northeast", "Southeast", "Southwest"],
  Southwest: ["Southeast", "Midwest", "West"], West: ["Southwest"],
};

export function inches(height: string) {
  const m = height.match(/^\s*(\d)\s*(?:'|’|ft|-|\s)\s*(\d{1,2})?/);
  return m ? Number(m[1]) * 12 + Number(m[2] ?? 0) : null;
}
export const positionCode = (p: string) => { const k = p.trim().toUpperCase(); return TYPICAL.men[k] ? k : ALIAS[p.trim().toLowerCase()] ?? null; };

export type Match = { program: Program; score: number; level: number; region: number; grades: number; why: string[]; fit: string };

const feet = (n: number) => `${Math.floor(n / 12)}'${Math.round(n % 12)}"`;

/** Ranks the men's or women's programs, whichever the player is after, by height for position, distance and GPA. It can't see skill, so it's a list to start from, not an evaluation. */
export function matchPrograms(p: Pick<Player, "height" | "position" | "gpa" | "state" | "squad"> & { grad_year?: number | null }, programs: Program[]): Match[] {
  const tall = inches(p.height), pos = positionCode(p.position), home = regionOf(p.state);
  return programs.filter((x) => x.squad === p.squad).map((program) => {
    const why: string[] = [];
    const { drop, max } = LEVEL[program.division as Division];
    const center = pos ? Math.round(TYPICAL[p.squad][pos] - drop * (p.squad === "women" ? 0.75 : 1)) : 0, gpa = `${TIERS[program.tier as Tier].toFixed(1)} GPA or better`;
    const fit = pos ? `${pos}s around ${feet(center - 2)} to ${feet(center + 2)}, ${gpa}` : gpa;
    const label = `${program.division === "NAIA" ? "an" : "a"} ${program.division} ${pos}`;
    let level = max / 2;
    if (tall && pos) {
      const over = tall - (TYPICAL[p.squad][pos] - drop * (p.squad === "women" ? 0.75 : 1));
      level = over >= 0 ? max - Math.min(12, over * 2) : Math.max(4, max + over * 8);
      why.push(over >= 0 ? `Good size for ${label}` : over > -2.5 ? `Slightly short for ${label}` : `Undersized for ${label}`);
    }
    let region = 12;
    if (home) {
      const near = NEXT_DOOR[home].includes(program.region as Region);
      region = program.state === p.state ? 25 : program.region === home ? 20 : near ? 10 : 4;
      why.push(program.state === p.state ? "In your state" : program.region === home ? "In your region" : near ? "One region over" : "Far from home");
    }
    if (p.grad_year) why.push(`Class of ${p.grad_year}`);
    if (isHbcu(program.conference)) why.push("HBCU");
    let grades = 15;
    if (p.gpa != null) {
      const over = p.gpa - TIERS[program.tier as Tier];
      grades = over >= 0 ? 30 - Math.min(8, over * 6) : Math.max(0, 30 + over * 40);
      why.push(over >= 0 ? "GPA in range" : over > -0.3 ? "GPA a little under" : "GPA well under");
    }
    [level, region, grades] = [level, region, grades].map(Math.round);
    return { program, score: level + region + grades, level, region, grades, why, fit };
  // Between equal scores, a school with a published email comes first.
  }).sort((a, b) => b.score - a.score || Number(!!contactOf(b.program)?.email) - Number(!!contactOf(a.program)?.email) || a.program.name.localeCompare(b.program.name));
}

/** The default order: strong scores first, but each division already on the list has to score higher to appear again. Scores don't change. */
export function mixDivisions(matches: Match[]): Match[] {
  const left = [...matches], used: Record<string, number> = {}, out: Match[] = [];
  const worth = (m: Match) => m.score - 7 * (used[m.program.division] ?? 0);
  // Past this many, plain score order is easier to follow.
  while (left.length && out.length < 15) {
    const best = left.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    out.push(best);
    used[best.program.division] = (used[best.program.division] ?? 0) + 1;
  }
  return [...out, ...left];
}

/** 20 to 50 programs that fit, mixed across divisions, with HBCUs kept in the list when they score close. */
export function fitList(matches: Match[], want = 40): Match[] {
  const mixed = mixDivisions(matches), n = Math.min(50, Math.max(20, want), mixed.length);
  const top = mixed.slice(0, n), have = new Set(top.map((m) => m.program.id));
  const extra = mixed.filter((m) => isHbcu(m.program.conference) && !have.has(m.program.id)).slice(0, 4);
  return [...top, ...extra].slice(0, 50);
}
