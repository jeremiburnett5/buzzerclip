/** Turns a pasted roster or a CSV file into rows a coach can check. No imports, so it runs in the browser and in tests. */
export type RosterRow = { jersey: string; name: string; position: string; height: string };
export const ROSTER_LIMIT = 100;

const POSITION: Record<string, string> = {
  pg: "PG", sg: "SG", sf: "SF", pf: "PF", c: "C", g: "Guard", f: "Forward", guard: "Guard", forward: "Forward", center: "C", centre: "C", post: "C", wing: "SF",
  "point guard": "PG", "shooting guard": "SG", "small forward": "SF", "power forward": "PF",
};
// Codes from other sports. Only trusted in their own column or at the end of a line, since many are also initials.
const OTHER = /^(qb|rb|fb|wr|te|ol|ot|og|dl|de|dt|lb|cb|db|fs|ss|gk|cm|cb|st|oh|mb|opp|rs|ds|lib|setter|libero|goalkeeper|goalie|midfielder|defender|striker)$/i;
const GRADE = /^(fr|so|jr|sr|freshman|sophomore|junior|senior|(9|10|11|12)th|20\d\d)\.?$/i;
const SUFFIX = /^(jr|sr|ii|iii|iv|v)\.?$/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const tidy = (s: string) => s.replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').replace(/''/g, '"').replace(/\u00a0/g, " ").replace(/[ ]+/g, " ").trim();

/** Reads the first position it knows, so "PG/SG" becomes PG. Returns "" for anything else. */
function readPosition(s: string) {
  const whole = POSITION[s.toLowerCase().replace(/\./g, "").trim()];
  if (whole) return whole;
  const parts = s.split(/[/,&-]/).map((x) => x.trim()).filter(Boolean);
  const all = parts.map((x) => POSITION[x.toLowerCase()] ?? (OTHER.test(x) ? x.toUpperCase() : ""));
  return parts.length && all.every(Boolean) ? all[0] : "";
}

/** 6'2", 6-2, 6 ft 2 in, 74 and the dates Excel makes out of 6-2 all become 6'2". */
export function readHeight(raw: string) {
  const s = tidy(raw).toLowerCase(), ft = (f: number, i: number) => (f >= 4 && f <= 7 && i <= 11 ? `${f}'${i}"` : "");
  let m = s.match(/^([4-7])\s*(?:'|-|\.|ft\.?|feet|\s)\s*(\d{1,2})?\s*(?:"|in\.?|inches)?$/);
  if (m) return ft(Number(m[1]), Number(m[2] ?? 0));
  if ((m = s.match(/^([4-7])$/))) return ft(Number(m[1]), 0);
  if ((m = s.match(/^(\d{2})\s*(?:"|in\.?|inches)?$/))) return ft(Math.floor(Number(m[1]) / 12), Number(m[1]) % 12);
  if ((m = s.match(/^(\d{1,2})-([a-z]{3})$/))) { const mon = MONTHS.indexOf(m[2]) + 1, day = Number(m[1]); return mon ? ft(mon, day) || ft(day, mon) : ""; }
  return "";
}

function readName(raw: string) {
  let s = tidy(raw).replace(/\([^)]*\)/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim();
  const [last, first, ...more] = s.split(",").map((x) => x.trim());
  if (first && !more.length) s = SUFFIX.test(first) ? `${last} ${first}` : `${first} ${last}`;
  return s.replace(/^[\s\-–—•|.:,]+|[\s\-–—•|:,]+$/g, "").slice(0, 60);
}
// 0 and 00 are different jerseys, but 07 is just 7.
const plain = (n = "") => (n === "00" ? n : n.replace(/^0(?=\d)/, ""));
const readJersey = (raw: string) => plain(tidy(raw).match(/^(?:#|no\.?\s*)?\s*(\d{1,2})(?:\.0)?$/i)?.[1]);

/** Tidies a row read by something else, such as the photo reader. */
export const cleanRow = (r: RosterRow): RosterRow => ({ jersey: readJersey(r.jersey), name: readName(r.name), position: readPosition(r.position) || tidy(r.position).slice(0, 30), height: readHeight(r.height) });

/** Splits delimited text, keeping quoted commas and line breaks together. A quote only opens a cell at its start, so 6'2" is left alone. */
function table(text: string, by: string) {
  const rows: string[][] = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === by) { rows[rows.length - 1].push(cell); cell = ""; }
    else if (c === "\n") { rows[rows.length - 1].push(cell); cell = ""; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

type Column = "jersey" | "name" | "first" | "last" | "position" | "height";
function readHeader(cells: string[]) {
  const at: Partial<Record<Column, number>> = {};
  cells.forEach((cell, i) => {
    const h = cell.toLowerCase().replace(/[^a-z#]/g, "");
    const k: Column | "" = /^(#|no|num|number|jersey|uniform)/.test(h) ? "jersey" : /^first/.test(h) ? "first" : /^(last|surname)/.test(h) ? "last"
      : /^((full|player|athlete|student)?name|players?|athletes?|(player|athlete)fullname)$/.test(h) ? "name" : /^pos/.test(h) ? "position" : /^(height|ht|hgt)/.test(h) ? "height" : "";
    if (k) at[k] ??= i;
  });
  return (at.name != null || at.last != null) && Object.keys(at).length > 1 ? at : null;
}

/** One line in no fixed order, such as: #4 Marcus Hill PG 6'2" */
function readLine(cells: string[]): RosterRow {
  const row: RosterRow = { jersey: "", name: "", position: "", height: "" }, left: string[] = [];
  for (const raw of cells) {
    const c = tidy(raw);
    if (!c || GRADE.test(c) || /^\d{2,3}\s*(lbs?\.?|pounds)$/i.test(c)) continue;
    if (!row.jersey && readJersey(c)) row.jersey = readJersey(c);
    else if (!row.height && /^[4-7]\s*['f-]|^\d{1,2}-[a-z]{3}$/i.test(c) && readHeight(c)) row.height = readHeight(c);
    else if (!row.position && readPosition(c)) row.position = readPosition(c);
    else if (/[a-z]/i.test(c)) left.push(c);
  }
  // A lone column is the whole player. With several, the first one that isn't a number, height or position is the name.
  let s = left[0] ?? "";
  if (left[1] && /^\S+$/.test(s) && /^\S+$/.test(left[1])) s = cells.length > 3 && !/\s/.test(left[1]) ? `${s} ${left[1]}` : s;
  const take = (re: RegExp) => { const m = s.match(re); if (m) s = `${s.slice(0, m.index)} ${s.slice(m.index! + m[0].length)}`.replace(/\s+/g, " ").trim(); return m; };
  take(/\([^)]*\)/); take(/\b\d{2,3}\s*(?:lbs?\b\.?|pounds\b)/i); take(/\bclass of 20\d\d\b|\b20\d\d\b/i);
  if (!row.height) { const m = take(/(?<![\w#])[4-7]\s*(?:'|ft\.?|feet)\s*(?:\d{1,2}(?!\d))?\s*(?:"|in\b\.?|inches\b)?|(?<![\w#-])[4-7]-\d{1,2}(?![\d-])"?/i); if (m) row.height = readHeight(m[0]); }
  if (!row.jersey) {
    if (/#\s*\d/.test(s)) take(/^\d{1,2}[.)]\s+/);
    row.jersey = plain((take(/#\s*(\d{1,2})(?!\d)/) ?? take(/^(?:no\.?\s*)?(\d{1,2})(?!\d)[.):]?/i) ?? take(/(?<!\S)(\d{1,2})$/))?.[1]);
  }
  s = s.replace(/[\s\-–—•|:,]+$/, "");
  if (!row.position) {
    const m = take(/(?<=\S\s)(?:point guard|shooting guard|small forward|power forward|guard|forward|cent(?:er|re))\b.*$/i) ?? take(/(?<=^|\s)[a-z]{1,3}(?:\s*[/&]\s*[a-z]{1,2})*$/i);
    if (m) { row.position = readPosition(m[0]); if (!row.position) s = `${s} ${m[0]}`; }
    if (!row.position) { const p = take(/(?<=^|\s)(?:PG|SG|SF|PF)(?=\s|$)/); if (p) row.position = p[0]; }
  }
  row.name = readName(s.replace(/\s+(?:fr|so|freshman|sophomore|junior|senior)\.?$/i, "").replace(/\s[-–—•|]\s?/g, " "));
  return row;
}

/** Reads a roster in any common layout. `skipped` holds lines that didn't look like a player, so nothing disappears quietly. */
export function parseRoster(text: string): { rows: RosterRow[]; skipped: string[] } {
  const clean = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
  let lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
  const count = (c: string) => lines.filter((l) => l.includes(c)).length;
  const by = count("\t") * 2 > lines.length ? "\t" : count(";") * 2 > lines.length ? ";" : count(",") * 2 > lines.length ? "," : "";

  if (by) {
    const cells = table(clean, by), top = cells.findIndex((r) => readHeader(r));
    if (top >= 0) {
      const at = readHeader(cells[top])!, get = (r: string[], k: Column) => (at[k] == null ? "" : r[at[k]] ?? "");
      const rows = cells.slice(top + 1).map((r) => ({
        jersey: readJersey(get(r, "jersey")), name: readName(at.name != null ? get(r, "name") : `${get(r, "first")} ${get(r, "last")}`),
        position: readPosition(tidy(get(r, "position"))) || tidy(get(r, "position")).slice(0, 30), height: readHeight(get(r, "height")),
      }));
      return { rows: rows.filter((r) => r.name), skipped: cells.slice(top + 1).filter((_, i) => !rows[i].name).map((r) => r.join(" ").trim()) };
    }
  }

  // Some pages copy every cell onto its own line. A line with only a number starts the next player.
  const lone = lines.filter((l) => /^#?\d{1,2}$/.test(l)).length;
  let cells: string[][];
  if (lone > 1 && lone * 2 <= lines.length) {
    cells = [];
    for (const l of lines) if (/^#?\d{1,2}$/.test(l)) cells.push([l]); else if (cells.length) cells[cells.length - 1].push(...l.split(/\s*[•|\t]\s*/)); else cells.push([l]);
    lines = cells.map((c) => c.join(" "));
  } else if (by) { cells = table(clean, by); lines = cells.map((c) => c.join(" ")); }
  else cells = lines.map((l) => l.split(/\s+[-–—|•]\s+|\s*[|•\t]\s*|,\s+/));

  const read = cells.map(readLine), found = read.some((r) => r.jersey || r.position || r.height);
  const isPlayer = (r: RosterRow) => !!r.name && (found ? !!(r.jersey || r.position || r.height) : /^\S+( \S+){1,3}$/.test(r.name));
  return { rows: read.filter(isPlayer), skipped: lines.filter((_, i) => !isPlayer(read[i])) };
}

/** What still needs fixing in each row, or "" when it's ready to save. */
export function checkRoster(rows: RosterRow[], taken: string[]) {
  const seen = new Map<string, number>();
  for (const r of rows) seen.set(r.jersey, (seen.get(r.jersey) ?? 0) + 1);
  return rows.map((r) => !r.name.trim() ? "Add a name." : !/^\d{1,2}$/.test(r.jersey) ? "Add a jersey number from 0 to 99."
    : taken.includes(r.jersey) ? `#${r.jersey} is already on this roster.` : seen.get(r.jersey)! > 1 ? `#${r.jersey} is listed twice.` : "");
}
