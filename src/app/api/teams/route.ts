import { member } from "@/lib/access";
import { newId, run } from "@/lib/db";
import { fail, str } from "@/lib/http";

export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  const b = await req.json();
  const name = str(b.name, 60);
  if (!name) return fail("Give the team a name.");
  const id = newId();
  run("INSERT INTO teams (id,userId,name,sport,season) VALUES (?,?,?,?,?)", id, user.id, name, str(b.sport, 40) || "Basketball", str(b.season, 40));
  return Response.json({ id });
}
