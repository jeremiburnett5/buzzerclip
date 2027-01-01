import "server-only";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { DATA_DIR, one } from "./db";

/** On a host that can only write a temporary folder, fill or rebuild the sample team. */
export function seedPreview() {
  if (DATA_DIR !== path.join(os.tmpdir(), "tapd-data")) return Promise.resolve();
  const player = one<{ name: string; slug: string }>("SELECT name, slug FROM players WHERE team_id='demo-team' AND jersey='3'");
  if (player?.name === "Maya Hill" && player.slug === "maya-hill") return Promise.resolve();
  const args = ["scripts/seed-demo.mjs", ...(player || one("SELECT id FROM teams WHERE id='demo-team'") ? ["--reset"] : [])];
  return new Promise<void>((resolve) => {
    const child = spawn(process.execPath, args, { stdio: "inherit", env: process.env });
    child.on("error", (e) => { console.warn("[seed]", e.message); resolve(); });
    child.on("exit", (code) => { if (code) console.warn("[seed] sample team was not created"); resolve(); });
  });
}
