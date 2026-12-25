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

const REGIONS = {
  Northeast: "CT DE MA MD ME NH NJ NY PA RI VT DC", Southeast: "AL AR FL GA KY LA MS NC SC TN VA WV",
  Midwest: "IA IL IN KS MI MN MO ND NE OH SD WI", Southwest: "AZ NM OK TX", West: "AK CA CO HI ID MT NV OR UT WA WY",
};
export type Region = keyof typeof REGIONS;
export const regionOf = (state: string) => (Object.keys(REGIONS) as Region[]).find((r) => REGIONS[r].split(" ").includes(state));
export const STATES = Object.values(REGIONS).join(" ").split(" ").sort();

const COACHES = ["Rivera", "Okafor", "Lindqvist", "Tran", "Whitfield", "Moreau", "Castellano", "Adeyemi", "Novak", "Pruitt", "Yamada", "Delacroix", "Haskins", "Bergstrom", "Iyer", "Fontaine"];

export const PROGRAMS = (Object.keys(LIST) as Division[]).flatMap((division) => LIST[division].map(([name, conference, state, tier], i) => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return { id: slug, name, division, conference, state, region: regionOf(state)!, tier,
    coach_name: `Coach ${COACHES[i % COACHES.length]}`, coach_email: `sample+${slug}@example.com` };
}));
