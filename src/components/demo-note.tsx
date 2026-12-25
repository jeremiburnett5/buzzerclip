import { env } from "@/lib/env";

/** Shown across the public demo, but not on recruiting pages. */
export const DemoNote = () => env("DEMO")
  ? <p className="bg-panel px-4 py-2 text-center text-sm text-dim">View-only demo with made-up players and sample film. Nothing can be added or changed.</p> : null;
