export const PLAY_TYPES = [
  { id: "three", label: "3PT", key: "1", color: "#8b5cf6", pre: 6, post: 2.5, weight: 4 },
  { id: "finish", label: "Finish", key: "2", color: "#a78bfa", pre: 6, post: 2.5, weight: 3 },
  { id: "assist", label: "Assist", key: "3", color: "#fafafa", pre: 6, post: 2.5, weight: 2 },
  { id: "steal", label: "Steal", key: "4", color: "#ddd6fe", pre: 4, post: 5, weight: 3 },
  { id: "block", label: "Block", key: "5", color: "#c4b5fd", pre: 5, post: 3, weight: 3 },
  { id: "rebound", label: "Rebound", key: "6", color: "#a1a1aa", pre: 4, post: 3, weight: 1 },
  { id: "defense", label: "Defense", key: "7", color: "#71717a", pre: 5, post: 3, weight: 1 },
  { id: "turnover", label: "Turnover", key: "8", color: "#b4535a", pre: 5, post: 2, weight: 0 },
  { id: "big", label: "Big Play", key: "9", color: "#7c3aed", pre: 7, post: 3, weight: 5 },
] as const;

export const POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;

export type PlayType = (typeof PLAY_TYPES)[number]["id"];
export const playType = (id: string) => PLAY_TYPES.find((p) => p.id === id) ?? PLAY_TYPES[0];
export const isPlayType = (v: unknown): v is PlayType => PLAY_TYPES.some((p) => p.id === v);

export type Team = { id: string; name: string; sport: string; season: string; created_at: string };
export type Player = {
  id: string; team_id: string; name: string; jersey: string; position: string;
  grad_year: number | null; height: string; gpa: number | null; bio: string;
  slug: string; city: string; state: string; squad: "men" | "women"; photo: number;
  email: string; phone: string; instagram: string; tiktok: string;
  hs_coach: string; hs_coach_contact: string; aau_coach: string; aau_coach_contact: string;
};
export type Game = {
  id: string; team_id: string; title: string; game_date: string;
  source: "upload" | "url" | "live";
  status: "waiting" | "processing" | "ready" | "failed" | "recording";
  step: string; error: string | null; file: string | null;
  duration: number; width: number; height: number; has_audio: number;
  ai_status: "idle" | "running" | "done" | "failed"; ai_message: string; created_at: string;
};
export type Tag = {
  id: string; game_id: string; player_id: string | null; type: PlayType;
  t: number; start: number; end: number; starred: number; note: string;
  source: "manual" | "live" | "ai"; created_at: string;
};
export type ReelKind = "coach" | "social";
/** How wide film fits a vertical reel: all of it over a blurred copy, or cropped to fill the screen. */
export type Framing = "full" | "zoomed";
/** What joins two clips. A fade dips to black and a flash to white, both in the clips' own time, so nothing gets longer. */
export type Transition = "cut" | "fade" | "flash";
/** `track` is a bundled beat's id, or "song" for the player's own upload. `game` is how loud the film stays underneath. */
export type Music = { track: string; volume: number; game: "off" | "low" | "full" };
export type Look = { framing: Framing; transition: Transition; labels: boolean; music: Music | null };
/** Coaches get clean cuts and game sound. The social edit gets fades and play labels. */
export const defaultLook = (kind: ReelKind): Look => ({ framing: "full", transition: kind === "coach" ? "cut" : "fade", labels: kind === "social", music: null });
export type Beat = { id: string; title: string; bpm: number; vibe: string; file: string };
/** Seconds of player card at the start of each reel, and of the card at the end. */
export const INTRO: Record<ReelKind, number> = { coach: 2.5, social: 2 };
export const OUTRO = 2;
/** A tagged play as the reel builder lists it. `length` is how long its game film runs. */
export type BuilderClip = Pick<Tag, "id" | "game_id" | "type" | "t" | "start" | "end" | "starred"> & { title: string; length: number };
export type Reel = {
  id: string; player_id: string; kind: ReelKind;
  status: "queued" | "rendering" | "ready" | "failed";
  progress: number; error: string | null; file: string | null;
  duration: number; clip_count: number; created_at: string;
};

export type ReelClip = { reel_id: string; idx: number; type: PlayType; title: string; t: number; at: number };

export type Program = {
  id: string; name: string; division: string; conference: string; state: string; region: string;
  squad: "men" | "women"; tier: string;
  athletics_url: string | null; team_url: string | null; staff_url: string | null;
  // Only ever what the school publishes, so any of these can be missing.
  head_coach_name: string | null; head_coach_title: string | null; head_coach_email: string | null;
  recruiting_coach_name: string | null; recruiting_coach_title: string | null; recruiting_coach_email: string | null;
  questionnaire_url: string | null; source_url: string | null; last_verified_at: string | null; last_checked_at: string | null;
  /** The school publishes an email, but this account's plan doesn't include it. */
  locked?: boolean;
};
export const OUTREACH = ["Matched", "Sent", "Viewed", "Replied"] as const;
export type OutreachStatus = (typeof OUTREACH)[number];
export type Outreach = {
  id: string; player_id: string; program_id: string; status: OutreachStatus; subject: string; body: string; updated_at: string;
};

export function clock(s: number) {
  const n = Math.max(0, Math.floor(s));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = String(n % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
}
