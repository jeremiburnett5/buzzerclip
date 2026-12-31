import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "./env";

const MODEL = env("AI_MODEL") || "claude-opus-5-6";

/** Off unless a key is set (or TAPD_AI=on, for people signed in with the ant CLI). */
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY || env("AI") === "on";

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
