const svg = { viewBox: "0 0 16 16", "aria-hidden": true, className: "size-4 shrink-0" } as const;

export const Star = ({ on }: { on?: boolean }) =>
  <svg {...svg} fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="m8 1.8 1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" /></svg>;
export const Dots = () => <svg {...svg} fill="currentColor"><circle cx="3" cy="8" r="1.4" /><circle cx="8" cy="8" r="1.4" /><circle cx="13" cy="8" r="1.4" /></svg>;
export const Arrow = () => <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></svg>;
