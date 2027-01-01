/** Makes key phrases stand out: **bold white** and __purple__. Keeps price ranges on one line. Set `light` on light backgrounds. */
export function Punch({ children, light }: { children: string; light?: boolean }) {
  return children.split(/(\*\*.+?\*\*|__.+?__|\$[\d,]+–\$[\d,]+\S*)/).map((part, i) => {
    if (/^\$.*–/.test(part)) return <span key={i} className="whitespace-nowrap">{part}</span>;
    if (!/^(\*\*|__)/.test(part)) return part;
    const purple = part[0] === "_";
    return <strong key={i} className={light ? `font-bold ${purple ? "text-[#c2410c]" : "text-[#161310]"}` : `font-semibold ${purple ? "text-[#ff4d1a]" : "text-white"}`}>{part.slice(2, -2)}</strong>;
  });
}
