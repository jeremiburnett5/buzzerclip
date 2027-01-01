const LEVELS = [
  ["D1", "The biggest stage, and far from the only one."],
  ["D2", "Serious competition, with athletic scholarships available."],
  ["D3", "No athletic scholarships, but academic and need-based aid can add up."],
  ["NAIA", "Often smaller schools, with athletic scholarships available."],
  ["Junior colleges", "Two years to play, grow and move on to a four-year school."],
  ["HBCUs", "Proud programs and deep tradition, at several of these levels."],
] as const;

/** Every kind of college Tapd helps people reach. */
export const Levels = () => <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-3">{LEVELS.map(([name, text]) => <li key={name} className="border-t-2 border-current/20 bg-panel p-3 sm:p-5"><h3 className="poster text-3xl leading-none uppercase sm:text-4xl">{name}</h3><p className="mt-2 text-sm leading-relaxed text-dim sm:text-base">{text}</p></li>)}</ul>;
