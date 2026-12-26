import type { Program } from "./types";

/** What the outreach page needs to know about who to write to. */
export type Contact = Pick<Program, "head_coach_name" | "head_coach_title" | "head_coach_email" | "recruiting_coach_name" | "recruiting_coach_title" | "recruiting_coach_email">;
export type Coach = { name: string; title: string; email: string | null };

/** The staff the school publishes: whoever handles recruiting first, then the head coach. Empty until a school's page has been read. */
export const coachesOf = (p: Contact): Coach[] => [
  { name: p.recruiting_coach_name, title: p.recruiting_coach_title, email: p.recruiting_coach_email },
  { name: p.head_coach_name, title: p.head_coach_title, email: p.head_coach_email },
].filter((c) => c.name).map((c) => ({ name: c.name!, title: c.title ?? "Coach", email: c.email }));

/** Who an email goes to: the recruiting coach's address, or the head coach's. With no address, the head coach is still worth naming. */
export const contactOf = (p: Contact): Coach | null => {
  const staff = coachesOf(p);
  return staff.find((c) => c.email) ?? staff.at(-1) ?? null;
};

export const lastName = (name: string) => name.replace(/,?\s+(jr|sr|ii|iii|iv|ed\.?d|ph\.?d)\.?$/i, "").trim().split(/\s+/).at(-1)!;
