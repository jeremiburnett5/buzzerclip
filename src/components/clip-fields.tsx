"use client";
import { useState } from "react";
import { SPEEDS, type Speed } from "@/lib/speed";
import { JERSEY_COLORS } from "@/lib/sports";

/** What the pages know about finding plays: whether it can run here (and if so, how soon plays are ready unless someone picks), and who a coach has scouted. `opponents` is null outside the coach area. */
export type Finder = { auto: Speed | false; opponents: { id: string; name: string; color: string }[] | null };
type Mode = "" | "player" | "team" | "scout";
export type Aim = { clip_mode?: string; target_jersey?: string; target_color?: string; opponent_id?: string | null; clip_speed?: string; player_id?: string };

function ColorField({ color, label, required }: { color: string; label: string; required?: boolean }) {
  const known = JERSEY_COLORS.find((c) => c.toLowerCase() === color.toLowerCase()), [pick, setPick] = useState<string>(known ?? (color ? "other" : ""));
  return <div className="grid gap-2"><label><span className="label">{label}</span><select className="field" value={pick} required={required} onChange={(e) => setPick(e.target.value)} {...(pick !== "other" && { name: "target_color" })}>
    <option value="">Choose a color</option>{JERSEY_COLORS.map((c) => <option key={c}>{c}</option>)}<option value="other">Other</option></select></label>
    {pick === "other" && <input name="target_color" aria-label={`${label}, in your own words`} className="field" maxLength={24} required placeholder="Light blue" defaultValue={known ? "" : color} />}</div>;
}

/** Who to look for in a game. `player` means one player's own upload, so there is nothing to choose between. */
export function ClipFields({ finder, aim = {}, player, start }: { finder: Finder; aim?: Aim; player?: boolean; start?: Mode }) {
  const { auto, opponents } = finder, uses: [Mode, string][] = player || !opponents ? [] : auto ? [["team", "Whole team"], ["player", "One player"], ["scout", "Scout an opponent"]] : [["", "Our game"], ["scout", "Scout an opponent"]];
  const [mode, setMode] = useState<Mode>((aim.clip_mode as Mode) || start || (auto ? (uses.length ? "team" : "player") : ""));
  const first = opponents?.find((o) => o.id === aim.opponent_id) ?? opponents?.[0], [rival, setRival] = useState(first?.id ?? ""), known = opponents?.find((o) => o.id === rival);
  const [speed, setSpeed] = useState<string>(aim.clip_speed || auto || "");
  if (!uses.length && !auto) return null;
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className={uses.length ? "label" : "sr-only"}>{auto ? "Find plays for" : "This game is"}</legend>
      <input type="hidden" name="clip_mode" value={mode} />
      {!!uses.length && <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-ink p-1">{uses.map(([id, text]) => <label key={id}
        className="grid min-h-11 cursor-pointer place-items-center rounded px-1 text-center text-sm leading-tight font-semibold text-dim hover:text-chalk has-checked:bg-raise has-checked:text-chalk has-focus-visible:outline-2 has-focus-visible:outline-accent-hi">
        <input type="radio" name="clip-use" className="sr-only" checked={mode === id} onChange={() => setMode(id)} />{text}</label>)}</div>}
      {mode === "scout" && <>
        {!!opponents?.length && <label><span className="label">Opponent</span><select name="opponent_id" className="field" value={rival} onChange={(e) => setRival(e.target.value)}>
          {opponents.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}<option value="">Add a new opponent</option></select></label>}
        {!known && <label><span className="label">Opponent&apos;s name</span><input name="opponent_name" className="field" required maxLength={60} placeholder="Central High" /></label>}
        <ColorField key={rival} label="Their jersey color in this game" color={aim.target_color || known?.color || ""} required /></>}
      {mode !== "scout" && auto && <div className={mode === "player" ? "grid grid-cols-2 items-start gap-3" : ""}>
        {mode === "player" && <label><span className="label">Jersey number</span><input name="target_jersey" className="field" inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} defaultValue={aim.target_jersey} /></label>}
        <ColorField label="Jersey color" color={aim.target_color ?? ""} /></div>}
      {auto && <div role="radiogroup" aria-label="When you want the plays" className="grid gap-1 rounded-md bg-ink p-1 min-[420px]:grid-cols-2">{(opponents ? SPEEDS.filter(([id]) => id !== "hour") : SPEEDS.filter(([id]) => id !== "night")).map(([id, text]) => <label key={id}
        className="grid min-h-11 cursor-pointer place-items-center rounded px-2 text-center text-sm leading-tight font-semibold text-dim hover:text-chalk has-checked:bg-raise has-checked:text-chalk has-focus-visible:outline-2 has-focus-visible:outline-accent-hi">
        <input type="radio" name="clip_speed" value={id} className="sr-only" checked={speed === id} onChange={() => setSpeed(id)} />{text}</label>)}</div>}
      {auto && <p className="text-sm text-dim">{mode === "scout" ? "We'll sort their baskets, turnovers and fast breaks into albums. Film cut in minutes. You can close the page once the video is uploaded." : "Optional. Fill this in and we'll find the plays for you. Highlights ready within an hour. You can close the page once the video is uploaded."} Automatic clipping works best when the score is visible in the video. Still frames from the game are sent to an AI service.</p>}
    </fieldset>
  );
}
export const readAim = (f: FormData): Aim => Object.fromEntries(["clip_mode", "target_jersey", "target_color", "opponent_id", "opponent_name", "clip_speed", "player_id"].map((k) => [k, f.get(k) ?? ""]));
