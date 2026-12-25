import { str } from "./http";
import { newId, newSlug, run } from "./db";
import { STATES } from "./programs";

/** Checks roster fields. Returns the values in column order, or a message to show. */
export function readPlayer(b: Record<string, unknown>) {
  const name = str(b.name, 60), jersey = str(b.jersey, 3).replace("#", "");
  if (!name) return "Enter the player's name.";
  if (!/^\d{1,2}$/.test(jersey)) return "Jersey number must be 0 to 99.";
  const year = str(String(b.grad_year ?? "")), gpa = str(String(b.gpa ?? ""));
  if (year && !/^20\d\d$/.test(year)) return "Grad year should look like 2027.";
  if (gpa && !(Number(gpa) >= 0 && Number(gpa) <= 5)) return "GPA should be between 0 and 5.";
  const state = str(b.state, 2).toUpperCase();
  if (state && !STATES.includes(state)) return "Pick a US state.";
  return [name, jersey, str(b.position, 30), year ? Number(year) : null, str(b.height, 12), gpa ? Number(gpa) : null, str(b.bio, 600),
    str(b.city, 60), state, b.squad === "women" ? "women" : "men"];
}

export function addPlayer(team: string, values: Exclude<ReturnType<typeof readPlayer>, string>) {
  const id = newId();
  run("INSERT INTO players (id,team_id,slug,name,jersey,position,grad_year,height,gpa,bio,city,state,squad) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id, team, newSlug(String(values[0])), ...values);
  return id;
}
