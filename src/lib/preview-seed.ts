import "server-only";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { DATA_DIR } from "./db";

/** A read-only host starts empty. Fill the sample team after the site is up. */
export function seedPreview() {
  if (DATA_DIR !== path.join(os.tmpdir(), "tapd-data")) return;
  const child = spawn(process.execPath, ["scripts/seed-demo.mjs"], { stdio: "inherit", env: process.env });
  child.on("error", (e) => console.warn("[seed]", e.message));
}
