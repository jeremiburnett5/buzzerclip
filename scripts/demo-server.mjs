// Serves the public, view-only demo. Run after "npm run build" and "npm run seed" with TAPD_DEMO=1.
// Every request that could change something is refused here, before the app sees it. The database
// is read-only too (src/lib/db.ts). This is not a Next.js proxy file because that would cut off
// uploads over 10 MB in the normal app.
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import Database from "better-sqlite3";
import next from "next";

if (!process.env.TAPD_DEMO) { console.error("Set TAPD_DEMO=1 to run the view-only demo."); process.exit(1); }
process.env.NODE_ENV = "production";
process.env.READ_ONLY_DEMO = "true";
const dir = path.resolve(import.meta.dirname, "..");
process.chdir(dir);

// The host's address isn't known when the sample is made, so the sample emails get it when the app starts.
const url = (process.env.TAPD_BASE_URL || process.env.RENDER_EXTERNAL_URL || (process.env.RAILWAY_PUBLIC_DOMAIN && `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) || "").replace(/\/+$/, "");
if (url) process.env.TAPD_BASE_URL = url;
// With no data yet, the app makes the database and adds the sample team itself (src/lib/sample-install.ts).
const file = path.join(path.resolve(process.env.TAPD_DATA_DIR || "data"), "tapd.db");
if (existsSync(file)) {
  const d = new Database(file);
  if (d.prepare("SELECT count(*) n FROM teams WHERE id<>'demo-team'").get().n) {
    console.error("This data folder has teams that aren't the demo. The public demo won't serve them."); process.exit(1);
  }
  d.close();
}

const app = next({ dev: false, dir });
const handle = app.getRequestHandler();
await app.prepare();

const reply = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json", Connection: "close" }); res.end(JSON.stringify(body)); };
const port = Number(process.env.PORT) || 3100;
createServer((req, res) => {
  res.setHeader("X-Robots-Tag", "noindex");
  const at = req.url.split("?")[0], size = Number(req.headers["content-length"]);
  if (req.method === "GET" || req.method === "HEAD") return handle(req, res);
  // Looking up a promo code only reads. Page opens are not logged.
  if (req.method === "POST" && at === "/api/promo" && size > 0 && size < 1000) return handle(req, res);
  if (req.method === "POST" && at === "/api/views") return reply(res, 200, { id: null });
  reply(res, 403, { error: "This is a view-only demo, so nothing can be added or changed." });
}).listen(port, process.env.HOST || "0.0.0.0", () => console.log(`View-only demo on port ${port}`));
