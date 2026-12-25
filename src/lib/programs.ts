// Starter list for the college matcher. Schools are real; every coach contact is made up and marked as a sample.
// Academic tiers are rough guesses for ranking, not admission requirements.
export const TIERS = { Elite: 3.7, Strong: 3.3, Standard: 2.7, Open: 2.0 } as const;
export type Tier = keyof typeof TIERS;
export const DIVISIONS = ["D1", "D2", "D3", "NAIA", "JUCO"] as const;
export type Division = (typeof DIVISIONS)[number];

const LIST: Record<Division, [name: string, conference: string, state: string, tier: Tier][]> = {
  D1: [
    ["Vermont", "America East", "VT", "Strong"], ["Colgate", "Patriot League", "NY", "Elite"], ["Yale", "Ivy League", "CT", "Elite"],
    ["Princeton", "Ivy League", "NJ", "Elite"], ["Drexel", "CAA", "PA", "Strong"], ["UNC Wilmington", "CAA", "NC", "Strong"],
    ["Davidson", "Atlantic 10", "NC", "Elite"], ["Furman", "Southern", "SC", "Strong"], ["Norfolk State", "MEAC", "VA", "Standard"],
    ["Belmont", "Missouri Valley", "TN", "Strong"], ["Drake", "Missouri Valley", "IA", "Strong"], ["Oakland", "Horizon League", "MI", "Standard"],
    ["South Dakota State", "Summit League", "SD", "Standard"], ["Stephen F. Austin", "Southland", "TX", "Standard"],
    ["Montana State", "Big Sky", "MT", "Standard"], ["UC Irvine", "Big West", "CA", "Elite"],
  ],
  D2: [
    ["Nova Southeastern", "Sunshine State", "FL", "Strong"], ["Augusta", "Peach Belt", "GA", "Standard"], ["Lincoln Memorial", "South Atlantic", "TN", "Standard"],
    ["Virginia Union", "CIAA", "VA", "Open"], ["Fairmont State", "Mountain East", "WV", "Standard"], ["Indiana (PA)", "PSAC", "PA", "Standard"],
    ["Saint Anselm", "Northeast-10", "NH", "Strong"], ["Ferris State", "GLIAC", "MI", "Standard"], ["Minnesota State Mankato", "Northern Sun", "MN", "Standard"],
    ["Northwest Missouri State", "MIAA", "MO", "Standard"], ["West Texas A&M", "Lone Star", "TX", "Standard"], ["Dallas Baptist", "Lone Star", "TX", "Standard"],
    ["Colorado School of Mines", "RMAC", "CO", "Elite"], ["Cal State San Bernardino", "CCAA", "CA", "Standard"], ["Point Loma Nazarene", "PacWest", "CA", "Strong"],
    ["Western Washington", "GNAC", "WA", "Standard"],
  ],
  D3: [
    ["Amherst", "NESCAC", "MA", "Elite"], ["Williams", "NESCAC", "MA", "Elite"], ["Swarthmore", "Centennial", "PA", "Elite"], ["New York University", "UAA", "NY", "Elite"],
    ["Emory", "UAA", "GA", "Elite"], ["Washington University in St. Louis", "UAA", "MO", "Elite"], ["Randolph-Macon", "ODAC", "VA", "Strong"],
    ["Christopher Newport", "Coast-to-Coast", "VA", "Strong"], ["Trine", "MIAA", "IN", "Standard"], ["Calvin", "MIAA", "MI", "Strong"],
    ["Illinois Wesleyan", "CCIW", "IL", "Strong"], ["Wisconsin-Oshkosh", "WIAC", "WI", "Standard"], ["Gustavus Adolphus", "MIAC", "MN", "Strong"],
    ["Mary Hardin-Baylor", "American Southwest", "TX", "Standard"], ["Pomona-Pitzer", "SCIAC", "CA", "Elite"], ["Whitworth", "Northwest", "WA", "Strong"],
  ],
  NAIA: [
    ["Indiana Wesleyan", "Crossroads League", "IN", "Standard"], ["Grace", "Crossroads League", "IN", "Standard"], ["Georgetown College", "Mid-South", "KY", "Standard"],
    ["Freed-Hardeman", "Mid-South", "TN", "Standard"], ["Loyola New Orleans", "Southern States", "LA", "Strong"], ["Faulkner", "Southern States", "AL", "Open"],
    ["Langston", "Sooner Athletic", "OK", "Open"], ["Oklahoma City", "Sooner Athletic", "OK", "Standard"], ["Morningside", "Great Plains", "IA", "Standard"],
    ["Dordt", "Great Plains", "IA", "Standard"], ["Carroll College", "Frontier", "MT", "Strong"], ["College of Idaho", "Cascade", "ID", "Strong"],
  ],
  JUCO: [
    ["Indian Hills CC", "ICCAC", "IA", "Open"], ["John A. Logan College", "Great Rivers", "IL", "Open"], ["Vincennes", "NJCAA Region 24", "IN", "Open"],
    ["Hutchinson CC", "KJCCC", "KS", "Open"], ["South Plains College", "WJCAC", "TX", "Open"], ["Ranger College", "NTJCAC", "TX", "Open"],
    ["Chipola College", "Panhandle", "FL", "Open"], ["Northwest Florida State", "Panhandle", "FL", "Open"], ["Salt Lake CC", "Scenic West", "UT", "Open"],
    ["Snow College", "Scenic West", "UT", "Open"], ["College of Southern Idaho", "Scenic West", "ID", "Open"], ["City College of San Francisco", "Coast", "CA", "Open"],
  ],
};

// Schools that only have one of the two teams. Everything in LIST has both.
const ONLY: Record<"men" | "women", [name: string, division: Division, conference: string, state: string, tier: Tier][]> = {
  men: [
    ["VMI", "D1", "Southern", "VA", "Standard"], ["Morehouse", "D2", "SIAC", "GA", "Strong"],
    ["Hampden-Sydney", "D3", "ODAC", "VA", "Strong"], ["Wabash", "D3", "North Coast", "IN", "Strong"],
  ],
  women: [
    ["Smith", "D3", "NEWMAC", "MA", "Elite"], ["Wellesley", "D3", "NEWMAC", "MA", "Elite"], ["Mount Holyoke", "D3", "NEWMAC", "MA", "Elite"],
    ["Bryn Mawr", "D3", "Centennial", "PA", "Elite"], ["Agnes Scott", "D3", "Collegiate Conference of the South", "GA", "Strong"], ["Meredith", "D3", "USA South", "NC", "Standard"],
  ],
};

const REGIONS = {
  Northeast: "CT DE MA MD ME NH NJ NY PA RI VT DC", Southeast: "AL AR FL GA KY LA MS NC SC TN VA WV",
  Midwest: "IA IL IN KS MI MN MO ND NE OH SD WI", Southwest: "AZ NM OK TX", West: "AK CA CO HI ID MT NV OR UT WA WY",
};
export type Region = keyof typeof REGIONS;
export const regionOf = (state: string) => (Object.keys(REGIONS) as Region[]).find((r) => REGIONS[r].split(" ").includes(state));
export const STATES = Object.values(REGIONS).join(" ").split(" ").sort();

const COACHES = ["Rivera", "Okafor", "Lindqvist", "Tran", "Whitfield", "Moreau", "Castellano", "Adeyemi", "Novak", "Pruitt", "Yamada", "Delacroix", "Haskins", "Bergstrom", "Iyer", "Fontaine"];

/** One row per team, so a school with both appears once for men and once for women, each with its own contact. */
export const PROGRAMS = (["men", "women"] as const).flatMap((squad) => [
  ...DIVISIONS.flatMap((d) => LIST[d].map(([name, conference, state, tier]) => ({ name, division: d, conference, state, tier }))),
  ...ONLY[squad].map(([name, division, conference, state, tier]) => ({ name, division, conference, state, tier })),
].map((p, i) => {
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + (squad === "women" ? "-women" : "");
  return { ...p, id: slug, squad, region: regionOf(p.state)!, coach_name: `Coach ${COACHES[(i + (squad === "women" ? 7 : 0)) % COACHES.length]}`, coach_email: `sample+${slug}@example.com` };
}));
