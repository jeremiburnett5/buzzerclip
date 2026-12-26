import { endSession } from "@/lib/auth";
import { demo } from "@/lib/env";

export async function POST() {
  if (!demo()) await endSession();
  return Response.json({ ok: true });
}
