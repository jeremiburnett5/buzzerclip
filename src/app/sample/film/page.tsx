import { redirect } from "next/navigation";
import { trySample } from "@/lib/sample-install";

export const dynamic = "force-dynamic";

/** Public sample film room. No sign-in. */
export default function SampleFilmPage() {
  trySample();
  redirect("/games/sample-game");
}
