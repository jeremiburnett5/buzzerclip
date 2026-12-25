import { str } from "./http";
import { newId, newSlug, run } from "./db";
import { STATES } from "./programs";

/** The order readPlayer returns. */
export const COLUMNS = ["name", "jersey", "position", "grad_year", "height", "gpa", "bio", "city", "state", "squad", "email", "phone", "instagram", "tiktok",
  "hs_coach", "hs_coach_contact", "aau_coach", "aau_coach_contact"];

// Accepts a handle, @handle or a pasted profile link.
const handle = (v: unknown) => str(v, 120).replace(/^https?:\/\/[^/]+\//i, "").replace(/^@/, "").replace(/[/?].*$/, "");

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
  const email = str(b.email, 120), phone = str(b.phone, 30), instagram = handle(b.instagram), tiktok = handle(b.tiktok);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Check the email address.";
  if (phone && !/^[\d\s().+-]{7,}$/.test(phone)) return "Check the phone number.";
  if (![instagram, tiktok].every((h) => /^[\w.]{0,30}$/.test(h))) return "Handles can only have letters, numbers, dots and underscores.";
  return [name, jersey, str(b.position, 30), year ? Number(year) : null, str(b.height, 12), gpa ? Number(gpa) : null, str(b.bio, 600),
    str(b.city, 60), state, b.squad === "women" ? "women" : "men", email, phone, instagram, tiktok,
    str(b.hs_coach, 60), str(b.hs_coach_contact, 120), str(b.aau_coach, 60), str(b.aau_coach_contact, 120)];
}

export function addPlayer(team: string, values: Exclude<ReturnType<typeof readPlayer>, string>) {
  const id = newId();
  run(`INSERT INTO players (id,team_id,slug,${COLUMNS}) VALUES (?,?,?${",?".repeat(COLUMNS.length)})`,
    id, team, newSlug(String(values[0])), ...values);
  return id;
}
