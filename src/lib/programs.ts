// Divisions, regions and academic tiers for the college matcher. The schools themselves are in catalog.ts, which only the server loads.
// Academic tiers are rough guesses for ranking, not admission requirements.
export const TIERS = { Elite: 3.7, Strong: 3.3, Standard: 2.7, Open: 2.0 } as const;
export type Tier = keyof typeof TIERS;
export const DIVISIONS = ["D1", "D2", "D3", "NAIA", "JUCO"] as const;
export type Division = (typeof DIVISIONS)[number];

const REGIONS = {
  Northeast: "CT DE MA MD ME NH NJ NY PA RI VT DC", Southeast: "AL AR FL GA KY LA MS NC SC TN VA WV",
  Midwest: "IA IL IN KS MI MN MO ND NE OH SD WI", Southwest: "AZ NM OK TX", West: "AK CA CO HI ID MT NV OR UT WA WY",
};
export type Region = keyof typeof REGIONS;
export const regionOf = (state: string) => (Object.keys(REGIONS) as Region[]).find((r) => REGIONS[r].split(" ").includes(state));
export const STATES = Object.values(REGIONS).join(" ").split(" ").sort();
const HBCU = /SWAC|MEAC|CIAA|SIAC|Southern Intercollegiate|Central Intercollegiate|Gulf Coast Athletic|HBCU/i;
export const isHbcu = (conference: string) => HBCU.test(conference);

const NAMES = "Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming,Washington DC".split(",");
const CODES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
const STATE_NAME = new Map(CODES.map((c, i) => [c, NAMES[i].toLowerCase()]));

const plain = (s: string) => s.toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9&]+/g, " ").trim();
const initials = (s: string) => s.replace(/[-–]/g, " ").split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join("").toLowerCase();

/** Finds a school by name, conference (or its initials, like NESCAC) or state. */
export function finds(q: string, p: { name: string; conference: string; state: string }) {
  const want = plain(q);
  if (!want) return true;
  // A state's two letters mean the state, not every name with those letters in it.
  if (STATE_NAME.has(want.toUpperCase())) return p.state === want.toUpperCase();
  return STATE_NAME.get(p.state)!.startsWith(want) || (want.length > 2 && initials(p.conference).startsWith(want)) || want.split(" ").every((w) => ` ${plain(p.name)} ${plain(p.conference)}`.includes(` ${w}`));
}
