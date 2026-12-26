const svg = { viewBox: "0 0 16 16", "aria-hidden": true, className: "size-4 shrink-0" } as const;

export const Star = ({ on }: { on?: boolean }) =>
  <svg {...svg} fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="m8 1.8 1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" /></svg>;
export const Dots = () => <svg {...svg} fill="currentColor"><circle cx="3" cy="8" r="1.4" /><circle cx="8" cy="8" r="1.4" /><circle cx="13" cy="8" r="1.4" /></svg>;
export const Arrow = () => <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" /></svg>;
export const Up = () => <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M8 13.5v-11M3 7.5l5-5 5 5" /></svg>;
export const Play = () => <svg {...svg} fill="currentColor"><path d="M4 2.2v11.6L13.6 8z" /></svg>;
export const Bolt = () => <svg {...svg} fill="currentColor"><path d="M9.2 1 3 9.2h4L6.4 15 13 6.6H8.7z" /></svg>;
export const Pause = () => <svg {...svg} fill="currentColor"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" /></svg>;
export const Sound = ({ off }: { off?: boolean }) => <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"><path fill="currentColor" d="M2 6v4h2.5L8 13V3L4.5 6z" />{off ? <path d="m10.5 6 4 4m0-4-4 4" /> : <path d="M10.5 5.5a3.6 3.6 0 0 1 0 5M12.4 3.6a6.3 6.3 0 0 1 0 8.8" />}</svg>;
export const Full = () => <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" /></svg>;
