import { member } from "@/lib/access";
import { fail, str } from "@/lib/http";
import { addOpponent } from "@/lib/target";

/** Adds a team to scout. The same name again gives back the one already there. */
export async function POST(req: Request) {
  const user = await member();
  if (user instanceof Response) return user;
  const b = await req.json().catch(() => ({})), name = str(b.name, 60);
  return name ? Response.json({ id: addOpponent(user.id, name, str(b.color, 24)).id }) : fail("Give the opponent a name.");
}
