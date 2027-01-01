import { redirect } from "next/navigation";
import { trySample } from "@/lib/sample-install";

export const dynamic = "force-dynamic";

/** Public sample recruiting page. No sign-in. */
export default function SamplePage() {
  trySample();
  redirect("/p/maya-hill?preview=1");
}
