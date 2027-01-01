// Puts the sample team from /sample into the app. The app also does this by itself when it starts.
// Run: npm run seed            (does nothing if it is already there)
//      npm run seed -- --reset (puts the sample back as it came; your own teams are untouched)
import "./ts-loader.mjs";

const { one } = await import("../src/lib/db.ts");
const { ensureSample } = await import("../src/lib/sample-install.ts");
const { env } = await import("../src/lib/env.ts");

const base = (env("BASE_URL") || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");
if (!/^https?:\/\/[^\s/]+/.test(base)) { console.error(`TAPD_BASE_URL should look like https://tapd.example.com, not "${base}".`); process.exit(1); }
const here = one("SELECT id FROM players WHERE id='sample-p3'"), reset = process.argv.includes("--reset");
ensureSample(reset);
console.log(here && !reset ? "The sample team is already here. To put it back as it came: npm run seed -- --reset"
  : `Demo ready. Start the app with npm run dev, then open:\n  ${base}/sample/film\n  ${base}/sample?preview=1`);
