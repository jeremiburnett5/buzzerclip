import { currentUser } from "@/lib/auth";
import { demo } from "@/lib/env";

/** Shown across the public demo, but not on recruiting pages and never to someone who is signed in. */
export async function DemoNote() {
  if (!demo() || await currentUser()) return null;
  return <p className="bg-panel px-4 py-2 text-center text-sm text-dim">View-only demo with made-up players and teams. Sample film from Pexels. Nothing can be added or changed.</p>;
}
