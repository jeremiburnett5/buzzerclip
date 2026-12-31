const LEVELS = [
  ["D1", "The biggest stage, and far from the only one."],
  ["D2", "Serious competition, with athletic scholarships available."],
  ["D3", "No athletic scholarships, but academic and need-based aid can add up."],
  ["NAIA", "Often smaller schools, with athletic scholarships available."],
  ["Junior colleges", "Two years to play, grow and move on to a four-year school."],
  ["HBCUs", "Proud programs and deep tradition, at several of these levels."],
] as const;

/** Every kind of college Tapd helps people reach. */
export const Levels = () => <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">{LEVELS.map(([name, text]) => <li key={name} className="rounded-lg border border-white/10 bg-panel p-4 sm:p-5"><h3 className="text-xl leading-tight sm:text-2xl font-bold tracking-[-0.02em]">{name}</h3><p className="mt-1.5 text-sm leading-relaxed text-dim sm:text-base">{text}</p></li>)}</ul>;
