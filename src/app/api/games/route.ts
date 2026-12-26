import { deny } from "@/lib/access";
import { newId, run } from "@/lib/db";
import { fail, str } from "@/lib/http";
import { importFrom } from "@/lib/ingest";

export async function POST(req: Request) {
  const b = await req.json();
  const no = await deny("team", str(b.team_id));
  if (no) return no;
  if (!["upload", "url", "live"].includes(b.source)) return fail("Unknown source.");
  const url = str(b.url, 2000);
  if (b.source === "url" && !url) return fail("Paste a link or a file path.");
  const id = newId();
  run("INSERT INTO games (id,team_id,title,game_date,source,status) VALUES (?,?,?,?,?,?)", id, b.team_id,
    str(b.title, 80) || "Untitled game", str(b.game_date, 10), b.source, b.source === "live" ? "recording" : "waiting");
  if (b.source === "url") importFrom(id, url);
  return Response.json({ id });
}
