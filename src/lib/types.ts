import type { PlayType, ScoutLabel } from "./sports";

// Play types live with the rest of the sport settings.
export { isPlayType, PLAY_TYPES, playType, type PlayType } from "./sports";

export const POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;

export type Team = { id: string; name: string; sport: string; season: string; created_at: string };
export type Player = {
  id: string; team_id: string; name: string; jersey: string; position: string;
  grad_year: number | null; height: string; gpa: number | null; bio: string;
  slug: string; city: string; state: string; squad: "men" | "women"; photo: number;
  email: string; phone: string; instagram: string; tiktok: string;
  hs_coach: string; hs_coach_contact: string; aau_coach: string; aau_coach_contact: string;
  parent_email: string; adult: number; parent_ok_at: string | null; list_ok_at: string | null; hidden_at: string | null;
};
export type Game = {
  id: string; team_id: string; title: string; game_date: string;
  source: "upload" | "url" | "live";
  status: "waiting" | "processing" | "ready" | "failed" | "recording";
  step: string; error: string | null; file: string | null;
  duration: number; width: number; height: number; has_audio: number;
  ai_status: "idle" | "running" | "done" | "failed"; ai_message: string; created_at: string;
  /** What automatic clipping looks for. Empty until someone says. */
  clip_mode: "" | "player" | "team" | "scout" | "highlight"; target_jersey: string; target_color: string; clip_speed: "" | "fast" | "hour" | "night";
  highlight_player_id: string | null;
  /** Set when the film is of a team being scouted. */
  opponent_id: string | null;
};
export type Tag = {
  id: string; game_id: string; player_id: string | null; type: PlayType;
  t: number; start: number; end: number; starred: number; note: string;
  source: "manual" | "live" | "ai"; created_at: string;
} & Spot;
/** The player a clip freezes on: when, and where in the picture from 0 to 1. Nothing is drawn while `spot_t` is empty. */
export type Spot = { spot_t: number | null; spot_x: number | null; spot_y: number | null; spot_by: "" | "auto" | "hand" };
/** Seconds a clip holds still for its spotlight. */
export const HOLD = 1;
/** Shown for film with no scoreboard, which isn't searched. */
export const NO_BOARD = "Automatic clipping works best when the scoreboard is visible in the video.";
/** The seconds a spotlight adds to a clip. None if trimming left its moment outside the clip. */
export const holdOf = (c: { start: number; end: number; spot_t?: number | null }) => (c.spot_t != null && c.spot_t >= c.start && c.spot_t <= c.end - 0.2 ? HOLD : 0);
/** Where a point in the film lands in a `W` by `H` picture, in pixels. Null when a zoomed picture cuts it off. */
export function spotIn(c: { spot_x: number | null; spot_y: number | null; gw: number; gh: number }, W: number, H: number, zoomed: boolean) {
  if (c.spot_x == null || c.spot_y == null || !c.gw || !c.gh) return null;
  const by = (zoomed ? Math.max : Math.min)(W / c.gw, H / c.gh);
  const x = (W - c.gw * by) / 2 + c.spot_x * c.gw * by, y = (H - c.gh * by) / 2 + c.spot_y * c.gh * by;
  // The circle is about as tall as a player filmed from the stands.
  return x >= 0 && x <= W && y >= 0 && y <= H ? { x, y, size: Math.round(Math.min(c.gw, c.gh) * by * 0.13) * 2 } : null;
}

/** A play automatic clipping found, waiting for someone to keep or drop it. */
export type Candidate = {
  id: string; game_id: string; t: number; type: PlayType; confidence: number; jersey: string; note: string;
  /** Whether the player we were looking for made it. */
  mine: "yes" | "no" | "unsure";
  /** "found" is waiting for its second look, "unchecked" never got one. */
  status: "found" | "checked" | "unchecked" | "rejected";
  player_id: string | null; review: "" | "keep" | "drop"; built: number; tag_id: string | null;
  /** Best guess at where the player is. It becomes the clip's spotlight only when `spot_by` is set. */
  loc_t: number | null; loc_x: number | null; loc_y: number | null; loc_conf: number; spot_by: "" | "auto" | "hand";
};

export type Opponent = { id: string; userId: string; name: string; color: string; created_at: string };
export type ScoutClip = {
  id: string; opponent_id: string; game_id: string; t: number; start: number; end: number; labels: ScoutLabel[];
  shot: string; turnover: string; result: string; jersey: string; confidence: number; note: string; private_note: string;
  starred: number; unsure: number; source: "ai" | "manual"; tag_id: string | null;
};
export type Album = { id: string; name: string; clips: string[] };
export type AlbumExport = { id: string; title: string; status: "queued" | "rendering" | "ready" | "failed"; progress: number; error: string | null; duration: number; clip_count: number };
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
/** A tagged play as the reel builder lists it. `length` is how long its game film runs, and `off_zoom` means a zoomed picture leaves its spotlight out. */
export type BuilderClip = Pick<Tag, "id" | "game_id" | "type" | "t" | "start" | "end" | "starred" | "spot_t"> & { title: string; length: number; off_zoom: boolean };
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
  follow_at?: string | null; opt_token?: string | null; replied_at?: string | null; approved_at?: string | null;
};

export function clock(s: number) {
  const n = Math.max(0, Math.floor(s));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = String(n % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
}
