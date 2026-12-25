import { str } from "./http";

/** Checks roster fields. Returns the values in column order, or a message to show. */
export function readPlayer(b: Record<string, unknown>) {
  const name = str(b.name, 60), jersey = str(b.jersey, 3).replace("#", "");
  if (!name) return "Enter the player's name.";
  if (!/^\d{1,2}$/.test(jersey)) return "Jersey number must be 0 to 99.";
  const year = str(String(b.grad_year ?? "")), gpa = str(String(b.gpa ?? ""));
  if (year && !/^20\d\d$/.test(year)) return "Grad year should look like 2027.";
  if (gpa && !(Number(gpa) >= 0 && Number(gpa) <= 5)) return "GPA should be between 0 and 5.";
  return [name, jersey, str(b.position, 30), year ? Number(year) : null, str(b.height, 12), gpa ? Number(gpa) : null, str(b.bio, 600)];
}
