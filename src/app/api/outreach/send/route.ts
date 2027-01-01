import { deny, member } from "@/lib/access";
import { fail, str } from "@/lib/http";
import { unlimited } from "@/lib/plans";
import { sendApproved } from "@/lib/send";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const no = await deny("player", str(b.player_id, 40));
  if (no) return no;
  const user = await member();
  if (user instanceof Response) return user;
  if (!unlimited(user)) return fail("All-Season includes sending to coaches.", 402, "upgrade");
  try { return Response.json(await sendApproved(str(b.player_id, 40))); }
  catch (e) { return fail((e as Error).message, 409); }
}
