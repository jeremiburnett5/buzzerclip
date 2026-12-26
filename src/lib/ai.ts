import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import fsp from "node:fs/promises";
import path from "node:path";
import { all, dirs, newId, one, run } from "./db";
import { enqueue, ffmpeg } from "./ffmpeg";
import { env } from "./env";
import { isPlayType, PLAY_TYPES, playType, type Game, type Player, type Tag, type Team } from "./types";

const MODEL = env("AI_MODEL") || "claude-opus-5-6";
const EVERY = Math.max(1, Number(env("AI_FRAME_SECONDS")) || 3);
const BATCH = 40;

/** Off unless a key is set (or TAPD_AI=on, for people signed in with the ant CLI). */
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY || env("AI") === "on";
export const aiFrames = (duration: number) => Math.ceil(duration / EVERY);

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["plays"],
  properties: {
    plays: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["seconds", "type", "jersey", "note"],
        properties: {
          seconds: { type: "number", description: "Time of the key moment, from the frame labels" },
          type: { type: "string", enum: PLAY_TYPES.map((p) => p.id) },
          jersey: { type: "string", description: "Jersey number if clearly readable, otherwise an empty string" },
          note: { type: "string", description: "What happened, in under 12 words" },
        },
      },
    },
  },
};

type Found = { seconds: number; type: string; jersey: string; note: string };

/** To use another vision model, replace this one function. */
async function detect(client: Anthropic, frames: { t: number; data: string }[], sport: string, roster: string): Promise<Found[]> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = frames.flatMap((f) => [
    { type: "text" as const, text: `${f.t}s` },
    { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: f.data } },
  ]);
  content.push({ type: "text", text: `These are frames from a ${sport} game, one every ${EVERY} seconds, each labeled with its time. `
    + `List the plays a coach would want to review. Only include plays the frames actually support; an empty list is a fine answer. `
    + `"three" is a made three, "finish" any other made basket, "defense" a stop that isn't a steal or block, "big" a standout play. `
    + `Our roster's jersey numbers: ${roster || "unknown"}.` });
  const res = await client.beta.messages.create({
    model: MODEL, max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason !== "end_turn") throw new Error(`The AI stopped early (${res.stop_reason}).`);
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return (JSON.parse(text) as { plays: Found[] }).plays;
}

const ROSTER = {
  type: "object", additionalProperties: false, required: ["players"],
  properties: { players: { type: "array", items: {
    type: "object", additionalProperties: false, required: ["jersey", "name", "position", "height"],
    properties: {
      jersey: { type: "string", description: "Jersey number, digits only" }, name: { type: "string", description: "First and last name" },
      position: { type: "string", description: "Position as printed" }, height: { type: "string", description: "Height as feet and inches, such as 6'2\"" },
    },
  } } },
};

/** Reads players off a photo of a roster or scorebook page. A coach checks every row before it's saved. */
export async function readRosterPhoto(jpeg: string) {
  const res = await new Anthropic().beta.messages.create({
    model: MODEL, max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema: ROSTER } },
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg } },
      { type: "text", text: "This is a photo of a sports team's printed roster or scorebook page. List each player on it. "
        + "Use an empty string for anything missing or not clearly readable, and never guess. If it shows two teams, list only the first. If there is no roster, return an empty list." },
    ] }],
  });
  if (res.stop_reason !== "end_turn") throw new Error(`The AI stopped early (${res.stop_reason}).`);
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return (JSON.parse(text) as { players: { jersey: string; name: string; position: string; height: string }[] }).players;
}

export function startDetect(gameId: string) {
  run("UPDATE games SET ai_status='running', ai_message='Waiting to start' WHERE id=?", gameId);
  const say = (m: string) => run("UPDATE games SET ai_message=? WHERE id=?", m, gameId);
  enqueue(async () => {
    const dir = path.join(dirs.tmp, `ai-${gameId}`);
    let added = 0;
    try {
      const game = one<Game>("SELECT * FROM games WHERE id=?", gameId)!;
      const team = one<Team>("SELECT * FROM teams WHERE id=?", game.team_id)!;
      const players = all<Player>("SELECT * FROM players WHERE team_id=?", team.id);
      await fsp.mkdir(dir, { recursive: true });
      say("Sampling frames");
      await ffmpeg(["-i", path.join(dirs.games, game.file!), "-an", "-vf", `fps=1/${EVERY}:start_time=0:round=down,scale=640:-2`, "-q:v", "5",
        path.join(dir, "%06d.jpg")]);
      const files = (await fsp.readdir(dir)).sort();
      const client = new Anthropic();
      for (let i = 0; i < files.length; i += BATCH) {
        say(`Watching ${Math.round((i / files.length) * 100)}%`);
        const frames = await Promise.all(files.slice(i, i + BATCH).map(async (f, k) => ({
          t: (i + k) * EVERY, data: (await fsp.readFile(path.join(dir, f))).toString("base64"),
        })));
        for (const p of await detect(client, frames, team.sport, players.map((x) => x.jersey).join(", "))) {
          if (!isPlayType(p.type) || !(p.seconds >= 0 && p.seconds <= game.duration)) continue;
          const near = one<Tag>("SELECT * FROM tags WHERE game_id=? AND type=? AND abs(t-?)<4", gameId, p.type, p.seconds);
          if (near) continue;
          const k = playType(p.type);
          run("INSERT INTO tags (id,game_id,player_id,type,t,start,end,note,source) VALUES (?,?,?,?,?,?,?,?,'ai')", newId(), gameId,
            players.find((x) => x.jersey === p.jersey.replace("#", ""))?.id ?? null, p.type, p.seconds,
            Math.max(0, p.seconds - k.pre), Math.min(game.duration, p.seconds + k.post), p.note.slice(0, 200));
          added++;
        }
      }
      run("UPDATE games SET ai_status='done', ai_message=? WHERE id=?", `Found ${added} new ${added === 1 ? "play" : "plays"}. Check each one.`, gameId);
    } catch (e) {
      const why = e instanceof Anthropic.AuthenticationError ? "Auto-detect isn't available right now."
        : e instanceof Anthropic.RateLimitError ? "Auto-detect is busy. Try again shortly." : "Auto-detect stopped early.";
      console.error("[auto-detect]", e);
      run("UPDATE games SET ai_status='failed', ai_message=? WHERE id=?", `${why}${added ? ` ${added} plays were saved.` : ""} You can keep tagging by hand.`, gameId);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
    }
  });
}
