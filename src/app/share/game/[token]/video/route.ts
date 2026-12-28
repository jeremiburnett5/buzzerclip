import path from "node:path";
import { dirs } from "@/lib/db";
import { fail, sendFile } from "@/lib/http";
import { sharedGame } from "@/lib/share";

/** The film behind a view-only link. It stops playing as soon as the link is reset. */
export async function GET(req: Request, ctx: RouteContext<"/share/game/[token]/video">) {
  const g = sharedGame((await ctx.params).token);
  if (!g) return fail("Not found", 404);
  const still = new URL(req.url).searchParams.has("poster");
  return sendFile(req, path.join(/* turbopackIgnore: true */ dirs.games, `${g.id}.${still ? "jpg" : "mp4"}`), still ? "image/jpeg" : "video/mp4");
}
