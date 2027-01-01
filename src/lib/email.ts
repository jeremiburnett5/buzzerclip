import { contactOf, lastName } from "./contact";
import { playType, type Player, type Program } from "./types";

export const MAX_WORDS = 74;
/** Added under the approved email when it goes out again after about 7 and 14 days. */
export const FOLLOW_UP = "Just checking you saw my film. Happy to send a full game if that's useful.";
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** A short note in the player's own voice: film first, facts, one question. */
export function draftEmail(p: Player, program: Program, team: string, film: string, topPlays: string[]) {
  const pos = p.position || "player", year = p.grad_year ? `${p.grad_year} ` : "";
  const from = [p.city, p.state].filter(Boolean).join(", ");
  const facts = [p.height, `${year}${pos}`].filter(Boolean).join(" ");
  const name = p.name.split(/\s+/).slice(0, 4).join(" ");
  const plays = topPlays.slice(0, 2).map((t) => ({ three: "threes", finish: "finishes", big: "big plays", defense: "defense" })[t] ?? `${playType(t).label.toLowerCase()}s`);
  const coach = contactOf(program);
  // Later lines are dropped first if long names push it over the limit.
  const lines = [
    `Film: ${film}`,
    `Coach${coach ? ` ${lastName(coach.name)}` : ""}, I'm ${name}, a ${facts}${from ? ` from ${from}` : ""}.${p.gpa != null ? ` ${p.gpa.toFixed(2)} GPA.` : ""}`,
    `Are you recruiting ${p.grad_year ? `${p.grad_year} ` : ""}${p.position ? `${p.position}s` : "players"} at ${program.name}? I'd like to know what you look for.`,
    `${plays.length ? `The reel is mostly ${plays.join(" and ")}. ` : ""}I can send a full game too.`,
  ];
  const sign = `${name}\n#${p.jersey}, ${team}`;
  while (words([...lines, sign].join(" ")) > MAX_WORDS && lines.length > 2) lines.pop();
  return { subject: [facts, p.gpa != null && `${p.gpa.toFixed(2)} GPA`, `${name} film`].filter(Boolean).join(", "), body: [...lines, sign].join("\n\n") };
}
