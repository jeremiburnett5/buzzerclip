// Everything that depends on the sport: play types, clip timing, and how automatic clipping looks for plays.
// Shared by the server and the browser. Only basketball is set up for automatic clipping.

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

export type PlayType = (typeof PLAY_TYPES)[number]["id"];
export const playType = (id: string) => PLAY_TYPES.find((p) => p.id === id) ?? PLAY_TYPES[0];
export const isPlayType = (v: unknown): v is PlayType => PLAY_TYPES.some((p) => p.id === v);

/** What a coach studies in an opponent's film. One clip can carry several. */
export const SCOUT_LABELS = [
  { id: "scoring", label: "Scoring", color: "#8b5cf6" },
  { id: "turnover", label: "Turnover", color: "#b4535a" },
  { id: "fastbreak", label: "Fast break", color: "#c4b5fd" },
  { id: "allowed", label: "Points allowed", color: "#a1a1aa" },
  { id: "freethrow", label: "Free throw", color: "#71717a" },
] as const;
export type ScoutLabel = (typeof SCOUT_LABELS)[number]["id"];
export const scoutLabel = (id: string) => SCOUT_LABELS.find((l) => l.id === id) ?? SCOUT_LABELS[0];
export const SHOTS = [["three", "3-pointer"], ["rim", "At the rim"], ["midrange", "Midrange"], ["unknown", "Unknown"]] as const;
export const TURNOVERS = [["bad pass", "Bad pass"], ["lost ball", "Lost ball"], ["violation", "Violation"], ["unknown", "Unknown"]] as const;
export const RESULTS = [["made", "Made"], ["missed", "Missed"], ["turnover", "Turnover"], ["foul", "Foul"], ["unknown", "Unknown"]] as const;
export type Shot = (typeof SHOTS)[number][0];
export const points = (shot: string) => (shot === "three" ? 3 : 2);

export const JERSEY_COLORS = ["White", "Black", "Red", "Blue", "Navy", "Green", "Yellow", "Gold", "Orange", "Purple", "Maroon", "Gray"] as const;

/** Who automatic clipping is looking for. `roster` is our jersey numbers, for reading blurry ones. */
export type Target = { mode: "player" | "team" | "scout"; jersey: string; color: string; roster: string };

/** How film is sampled. `width` is the long edge in pixels, `overlap` the seconds two neighbouring requests share. */
type Settings = {
  scan: { fps: number; width: number; overlap: number };
  /** The pictures for a closer look, in seconds from the key moment: large ones around it, and small ones for what led up to it and what the score did next. */
  verify: { near: readonly number[]; width: number; far: readonly number[]; farWidth: number; sharpWidth: number };
  /** Two finds of the same play type this close together are one play. */
  same: number;
  /** Seconds before the key moment that the spotlight freezes on. */
  spotLead: number;
};
/** `fresh` leaves out what earlier looks thought, for a second opinion. `board` is what the scoreboard did, when it could be read. */
export type Look = { fresh?: boolean; board?: { ours: boolean; points: number; from: number; to: number } };
type Highlights = Settings & {
  finds: readonly PlayType[];
  scanPrompt: (t: Target) => string;
  verifyPrompt: (t: Target, play: { t: number; type: string; jersey: string; note: string }, spot: number, how?: Look) => string;
};
type Scouting = Settings & {
  /** Clip length: seconds before and after the key moment, and the shortest and longest a clip may be. */
  clip: { pre: number; post: number; min: number; max: number };
  scanPrompt: (t: Target) => string;
  verifyPrompt: (t: Target, play: { t: number; labels: string[]; jersey: string; note: string }, how?: Look) => string;
};
/** Film with no scoreboard: every shot is listed whether or not it went in, and then the hoop is watched up close. */
type Shots = {
  scan: Settings["scan"];
  /** Two sightings of a shot by the same team this close together are one shot. */
  same: number;
  listPrompt: (t: Target) => string;
  /** Asks where the hoop is in each frame, and who shot. */
  hoopPrompt: (t: Target, t0: number) => string;
  /** Asks whether the ball went in, from close-ups of the hoop and small frames of what came next. */
  rimPrompt: (t: Target, shot: { t: number; ours: boolean; line: boolean }) => string;
};
export type Sport = { name: string; highlights: Highlights; scouting: Scouting; shots: Shots };

// At 1120 pixels a text reader read as many jersey numbers as at 1280, but the first look placed plays worse and was much less sure of them, so it stays at 1280.
const SAMPLING: Settings = { scan: { fps: 1, width: 1280, overlap: 10 }, verify: { near: Array.from({ length: 21 }, (_, i) => i / 2 - 6), width: 960, far: [7, 10], farWidth: 640, sharpWidth: 1280 }, same: 4, spotLead: 1.5 };
/** Below this, a play is marked "Check this". */
export const UNSURE = 0.7;
const RATE = "usually one per second and further apart when play is slow or stopped";
const LABELED = "Each frame is labeled with its time in the game film, in seconds.";
const SKIP = "Ignore replays, warmups, halftime, timeouts and crowd shots.";
const LINE = `Free throws are never baskets. In a free throw the game clock is stopped, the other players stand lined up along the sides of the lane, and one player shoots from the free throw line with nobody guarding them. Each made one adds exactly 1 to the score, while a basket adds 2 or 3.`;
/** The questions about the score that the answer is held to. */
const SCORE = `Set "free_throw" to true if the players were lined up along the lane for a free throw. For "points", compare the scoreboard just before with just after, once it has caught up, and say how much this one play added: "0", "1", "2" or "3", or "unseen" if you can't read it both times. Free throws often come in pairs seconds apart, so count only this one. For "scored_by", say whose score went up: "scouted" or "other", or "unseen" if you can't tell. For anything that isn't a score, use false, "unseen" and "unseen".`;
const told = (b: NonNullable<Look["board"]>, team: string, other: string) => `The scoreboard was read separately and is certain: ${b.ours ? team : other} scored ${b.points} between ${b.from.toFixed(1)}s and ${b.to.toFixed(1)}s, and the shot itself went up before that, usually 1 to 4 seconds. Every time and place you give must be the shot, not the moment the score changed.`;
const who = (t: Target) => t.mode === "player"
  ? `The player we care about wears number ${t.jersey}${t.color ? ` in a ${t.color} jersey` : ""}. Their team is "our team".`
  : `"Our team" wears ${t.color} jerseys.`;
const TYPES = `Play types: "three" is a made three-pointer, "finish" any other made basket, "assist" a pass that leads straight to a made basket, "steal", "block", "defense" a strong stop that isn't a steal or block, and "big" a standout play that fits none of these. A free throw is none of these, so leave it out.`;

const BASKETBALL: Sport = {
  name: "Basketball",
  highlights: {
    ...SAMPLING,
    finds: ["three", "finish", "assist", "steal", "block", "defense", "big"],
    scanPrompt: (t) => `These are still frames from a basketball game, ${RATE}. ${LABELED}

${who(t)}${t.roster ? ` Jersey numbers on our roster: ${t.roster}.` : ""}

List every possible highlight by our team: made baskets, assists, steals, blocks, strong defensive stops and standout plays. A second check removes mistakes later, so include plays you are unsure about and give them a low confidence. Between two frames a shot can leave the hand and drop through the net, so judge from the players, the ball, the net and how the teams move afterwards. Leave out routine plays such as ordinary rebounds and passes, and plays clearly made by the other team. ${SKIP} An empty list is fine when nothing happens.

${TYPES}

For each play give the time of the key moment from the frame labels, and your confidence from 0 to 1. Give the jersey number of the player who made it only if you can read it, otherwise an empty string. Then pick one frame where you can see that player: give its time, the pixel position of the middle of their body in that frame, and how sure you are of that position from 0 to 1. Identify players only by jersey number, jersey color and position on the court.`,
    verifyPrompt: (t, p, spot, how = {}) => `These frames cover a few seconds of a basketball game. ${LABELED} Any images labeled "Close-up" are enlarged crops of the player thought to have made the play.

${who(t)}${t.roster ? ` Jersey numbers on our roster: ${t.roster}.` : ""}

${how.fresh ? `Something may have happened near ${p.t}s, or nothing at all.` : `A first pass thought there was a "${p.type}" near ${p.t}s${p.jersey ? ` by number ${p.jersey}` : ""}${p.note ? ` (${p.note})` : ""}. It is often wrong.`}${how.board ? ` ${told(how.board, "our team", "the other team")}` : ""} Decide from the frames whether our team really made a highlight here worth keeping. ${SKIP}

${TYPES}

Give the play type, the exact time of its key moment, and your confidence from 0 to 1. ${t.mode === "player" ? `Say whether number ${t.jersey} made the play: "yes" only if the number or an unbroken view of that player supports it, "no" if it was clearly someone else, otherwise "unsure".` : `For "target", say "yes" if our team clearly made the play, "no" if the other team did, otherwise "unsure".`} Give the jersey number you read, or an empty string.

Then look only at the frame labeled ${spot}s. Find the player who made the play in that frame, and give the pixel position of the middle of their body and how sure you are from 0 to 1. Use 0 if they are hidden or not in that frame. Identify players only by jersey number, jersey color and position on the court.`,
  },
  scouting: {
    ...SAMPLING,
    clip: { pre: 7, post: 3, min: 8, max: 20 },
    scanPrompt: (t) => `These are still frames from a basketball game, ${RATE}. ${LABELED}

A coach is scouting the team in ${t.color} jerseys. Call them the scouted team. List these events:
- "scoring": the scouted team makes a field goal. Give the shot type: "three", "rim" for a layup, dunk or tip-in, "midrange", or "unknown".
- "freethrow": the scouted team makes a free throw. Never also "scoring". Don't list the other team's free throws at all, and never as "allowed".
- "turnover": the scouted team loses the ball without shooting. Give a type when it is clear: "bad pass", "lost ball" or "violation", otherwise "unknown".
- "fastbreak": the scouted team pushes the ball up in transition before the defense is set, whether or not it scores. Give the result.
- "allowed": the other team makes a field goal. Give the shot type.

One event can carry several labels: a made layup on a fast break is one event labeled both "scoring" and "fastbreak". ${LINE}

Don't list routine possessions, ordinary passes or missed half-court shots. ${SKIP} If the picture shows a scoreboard, a score change is good extra evidence that a basket went in and whether it was worth 2 or 3, but plenty of film has no scoreboard. An empty list is fine.

${SCORE}

For each event give the time of the key moment from the frame labels, and where a clip should start and end so the coach sees the setup and a moment after, usually 8 to 12 seconds in all and never over 20. Give the jersey number of the scouted team's player only if you can read it, otherwise an empty string. Don't name set plays or defenses. Then pick one frame where you can see that player: give its time, the pixel position of the middle of their body in that frame, and how sure you are of that position from 0 to 1, or 0 if you can't tell. Identify players only by jersey number and color.`,
    verifyPrompt: (t, p, how = {}) => `These frames cover a few seconds of a basketball game. ${LABELED}

A coach is scouting the team in ${t.color} jerseys. ${how.fresh ? `Something may have happened near ${p.t}s: a basket by either team, a free throw, a turnover, a fast break, or nothing at all.` : `A first pass marked this moment, near ${p.t}s, as ${p.labels.join(" and ")}${p.jersey ? ` by number ${p.jersey}` : ""}${p.note ? ` (${p.note})` : ""}. It can be wrong.`}${how.board ? ` ${told(how.board, `the team in ${t.color}`, "the other team")}` : ""} Decide from the frames what really happened. ${SKIP}

Labels: "scoring" is a field goal made by the team in ${t.color}, "freethrow" a free throw they made, "turnover" the team in ${t.color} losing the ball without shooting, "fastbreak" that team pushing in transition whether or not it scores, "allowed" a field goal made by the other team. Use every label that fits. If none fits, say it is not real. ${LINE} A free throw by the other team fits no label, so it is not real.

Give the exact time of the key moment, the shot type, turnover type and result where they apply, your confidence from 0 to 1, and the jersey number of the ${t.color} player if you can read it, otherwise an empty string. A visible scoreboard is good extra evidence. It can take several seconds to change, so compare the first frames with the last: if the score never changes, the shot almost certainly missed. ${SCORE}

If the team in ${t.color} scored, also pick the frame that best shows the player who scored, as the shot leaves their hand or just before. Give its time, the pixel position of the middle of their chest in that frame, and how sure you are of that position from 0 to 1. Use 0 for all of these if nobody in ${t.color} scored or you can't tell who did. Identify players only by jersey number and color.`,
  },
  shots: {
    scan: { fps: 2, width: 1280, overlap: 8 }, same: 2.5,
    listPrompt: (t) => `These are still frames from a basketball game, usually two per second and further apart when play is stopped. ${LABELED}

One team wears ${t.color || "the home"} jerseys${t.color ? `. Call them "ours", and the team they are playing "theirs"` : `. Call the team of number ${t.jersey} "ours", and the other team "theirs"`}. List every shot at the basket by either team, whether it goes in or not: jump shots, threes, layups, dunks, tip-ins, putbacks and free throws. Go through the frames in order and don't skip any: a missed shot matters here as much as a made one, because a closer look later decides which went in. Don't try to work out the score, and don't leave a shot out because you can't see how it ended.

Signs of a shot: a player rises with the ball above their head, the ball is in the air near a hoop, players turn to the hoop and crowd under it for a rebound, or one team suddenly has the ball under its own basket and heads the other way. Passes, dribbles and shots taken after a whistle or in warmups are not shots. ${SKIP}

For each shot give:
- "seconds": the frame where the ball leaves the shooter's hand.
- "team": "ours" or "theirs", from the shooter's jersey color.
- "kind": "three", "rim" for a layup, dunk or tip-in, "midrange", "freethrow", or "unknown". In a free throw the other players stand lined up along the lane and nobody guards the shooter.
- "result": "made", "missed" or "unknown". A guess is fine.
- "confidence": how sure you are, from 0 to 1, that a shot was taken.
- "jersey": the shooter's number only if you can clearly read it, otherwise an empty string.
- "note": a few words on the shot.

An empty list is fine if nobody shoots.`,
    hoopPrompt: (t, t0) => `These frames cover a few seconds of a basketball game. ${LABELED}

Someone takes a shot near ${t0}s. One team wears ${t.color || "the home"} jerseys${t.color ? "" : ` and has number ${t.jersey}`}: call them "ours", and the other team "theirs".

First, find the hoop the shot goes at. In "hoops", for every frame where that hoop is in the picture, give the frame's time and the pixel position of the middle of the orange rim. Always the same hoop, even when the camera moves.

Then find the player who takes the shot. Give "team" as "ours", "theirs" or "unsure", and "kind" as "three", "rim" for a layup, dunk or tip-in, "midrange", "freethrow" if the other players stand lined up along the lane and nobody guards the shooter, or "unknown". Give the frame where the shooter still has the ball or has just let it go in location_seconds, with x and y at the middle of their body in pixels in that frame, and location_confidence from 0 to 1, or 0 if you can't tell who shot. People on the bench or the sideline aren't playing. Identify players only by jersey number and color.`,
    rimPrompt: (t, shot) => `A ${shot.line ? "free throw" : "shot"} went up near ${shot.t}s in a basketball game, by ${t.color ? `the team ${shot.ours ? "in" : "playing against the team in"} ${t.color}` : shot.ours ? "the home team" : "the visiting team"}. Did it go in?

The pictures labeled "Hoop at" are full-size close-ups that follow the hoop, five per second. The ones labeled "Later" are the whole court in the seconds after.

Go through the close-ups in order and follow the ball. It went in if the ball drops through the ring and then shows inside or right below the net, or the net jumps or swings straight after the ball reaches it. It missed if the ball bounces up or away from the ring, comes off the glass without dropping through, falls in front of or behind the net, or is blocked or never gets there. The ball passing behind or in front of the net can look like a make, so check the frames on both sides of it.

Then use the later pictures. After a made basket, the other team picks the ball up under the hoop and passes it in from behind the baseline, while the shooters run back. After a miss, players jump and crowd for the rebound, and play goes on without a pass from behind the line.

If a miss is put back in by the same team within these pictures, say it went in, with the time it did. Give "went_in" as "yes", "no" or "unsure", your confidence from 0 to 1, "seconds" for when the ball reached the ring, and in "note" a few words on what you saw. Use "unsure" if the close-ups don't show the ball at the hoop and the later pictures don't settle it. Don't guess.`,
  },
};

/** Settings for a sport's automatic clipping, or undefined where it isn't available. */
export const autoclipFor = (sport: string): Sport | undefined => (sport === BASKETBALL.name ? BASKETBALL : undefined);
