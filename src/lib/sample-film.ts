import type { ScoutLabel } from "./sports";

/** The sample game is stock clips from Pexels, joined in this order: clip, second it starts from, seconds used. Credits are in sample/CREDITS.md. */
export const FILM = [["12", 0, 20], ["6767262", 0, 10], ["11", 2, 5.2], ["05", 0, 13.8], ["06", 0, 11.2], ["07", 0, 9.2], ["01", 0, 11], ["02", 0, 12.2]] as const;
export type Shown = (typeof FILM)[number][0];
export const FILM_LENGTH = FILM.reduce((n, [, , len]) => n + len, 0);

/** Turns a moment in one stock clip into a moment in the joined sample game. */
export function inFilm(clip: Shown, t: number) {
  let at = 0;
  for (const [name, from, len] of FILM) { if (name === clip) return Math.round((at + t - from) * 100) / 100; at += len; }
  throw new Error(`No clip ${clip} in the sample game`);
}

type Play = { clip: Shown; t: number; start: number; end: number; labels: ScoutLabel[]; jersey: string; shot?: string; turnover?: string };
/** The made-up opponent's plays, matched by eye to what each clip shows. Times are seconds in the stock clip. */
const CENTRAL: Play[] = [
  { clip: "12", t: 7.4, start: 3.2, end: 8.6, labels: ["allowed"], shot: "rim", jersey: "" },
  { clip: "05", t: 2.6, start: 0.4, end: 4.4, labels: ["scoring"], shot: "midrange", jersey: "91" },
  { clip: "05", t: 9.2, start: 6.2, end: 12.4, labels: ["fastbreak"], jersey: "10" },
  { clip: "06", t: 2.9, start: 0.6, end: 4, labels: ["allowed"], shot: "rim", jersey: "" },
  { clip: "07", t: 1.9, start: 0.3, end: 2.7, labels: ["scoring"], shot: "rim", jersey: "7" },
  { clip: "07", t: 5.6, start: 3.4, end: 8, labels: ["turnover"], turnover: "bad pass", jersey: "7" },
  { clip: "01", t: 6.7, start: 4.6, end: 7.5, labels: ["scoring"], shot: "rim", jersey: "12" },
  { clip: "01", t: 10, start: 7.8, end: 10.9, labels: ["scoring"], shot: "rim", jersey: "21" },
  { clip: "02", t: 10.6, start: 7.8, end: 12, labels: ["fastbreak"], jersey: "15" },
];
export const centralPlays = () => CENTRAL.map((p) => ({ ...p, shot: p.shot ?? "", turnover: p.turnover ?? "", t: inFilm(p.clip, p.t), start: inFilm(p.clip, p.start), end: inFilm(p.clip, p.end) }));
