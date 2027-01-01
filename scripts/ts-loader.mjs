// Lets plain Node scripts load the app's TypeScript. Import this first. Needs Node 22.18 or newer.
import { registerHooks } from "node:module";
import path from "node:path";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) { console.error("This needs Node 22.18 or newer."); process.exit(1); }
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    return next(spec.startsWith("./") && !path.extname(spec) && ctx.parentURL?.includes("/src/lib/") ? `${spec}.ts` : spec, ctx);
  },
});
process.chdir(path.resolve(import.meta.dirname, ".."));
