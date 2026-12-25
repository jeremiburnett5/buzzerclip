export const PLAY_TYPES = [
  { id: "score", label: "Score", key: "1", color: "#ffb020", pre: 6, post: 2.5, weight: 3 },
  { id: "assist", label: "Assist", key: "2", color: "#5aa9ff", pre: 6, post: 2.5, weight: 2 },
  { id: "defense", label: "Defense", key: "3", color: "#35d08f", pre: 5, post: 3, weight: 2 },
  { id: "turnover", label: "Turnover", key: "4", color: "#ff6b8a", pre: 5, post: 2, weight: 0 },
  { id: "big", label: "Big Play", key: "5", color: "#ff5a1f", pre: 7, post: 3, weight: 4 },
] as const;

export type PlayType = (typeof PLAY_TYPES)[number]["id"];
export const playType = (id: string) => PLAY_TYPES.find((p) => p.id === id) ?? PLAY_TYPES[0];
export const isPlayType = (v: unknown): v is PlayType => PLAY_TYPES.some((p) => p.id === v);

export type Team = { id: string; name: string; sport: string; season: string; created_at: string };
export type Player = {
  id: string; team_id: string; name: string; jersey: string; position: string;
  grad_year: number | null; height: string; gpa: number | null; bio: string;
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
export type Reel = {
  id: string; player_id: string; kind: ReelKind;
  status: "queued" | "rendering" | "ready" | "failed";
  progress: number; error: string | null; file: string | null;
  duration: number; clip_count: number; created_at: string;
};

export function clock(s: number) {
  const n = Math.max(0, Math.floor(s));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = String(n % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
}
