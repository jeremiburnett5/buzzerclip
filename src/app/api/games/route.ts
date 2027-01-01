import { deny } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { gameLimit, NeedsPlan } from "@/lib/billing";
import { newId, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { importFrom, maxMb, TooBig } from "@/lib/ingest";
import { readTarget } from "@/lib/target";

export async function POST(req: Request) {
  const b = await req.json();
  const no = await deny("team", str(b.team_id));
  if (no) return no;
  if (!["upload", "url", "live"].includes(b.source)) return fail("Unknown source.");
  const url = str(b.url, 2000);
  if (b.source === "url" && !url) return fail("Paste a link or a file path.");
  if (Number(b.size) > maxMb() * 2 ** 20) return fail(new TooBig().message, 413);
  try { gameLimit((await currentUser())!); } catch (e) { if (e instanceof NeedsPlan) return fail(e.message, 402, "upgrade"); throw e; }
  const aim = readTarget(b, (await currentUser())!.id);
  if (typeof aim === "string") return fail(aim);
  const id = newId();
  run("INSERT INTO games (id,team_id,title,game_date,source,status,clip_mode,target_jersey,target_color,opponent_id,clip_speed,highlight_player_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", id, b.team_id,
    str(b.title, 80) || (aim.clip_mode === "highlight" ? "Highlight reel" : "Untitled game"), str(b.game_date, 10), b.source, b.source === "live" ? "recording" : "waiting",
    aim.clip_mode, aim.target_jersey, aim.target_color, aim.opponent_id, aim.clip_speed, aim.highlight_player_id ?? null);
  if (b.source === "url") importFrom(id, url);
  return Response.json({ id });
}
