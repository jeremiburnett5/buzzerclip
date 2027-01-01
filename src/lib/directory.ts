import "server-only";
import { one } from "./db";

export type DirectoryCount = { sport: string; programs: number; coaches: number; emails: number; loaded: boolean };

/** How many programs and coaches are in the directory. Other sports stay at zero until their lists exist. */
export function directoryCounts(): DirectoryCount[] {
  const programs = one<{ n: number }>("SELECT count(*) n FROM programs")!.n;
  const coaches = one<{ n: number }>("SELECT count(*) n FROM programs WHERE head_coach_name IS NOT NULL OR recruiting_coach_name IS NOT NULL")!.n;
  const emails = one<{ n: number }>("SELECT count(*) n FROM programs WHERE head_coach_email IS NOT NULL OR recruiting_coach_email IS NOT NULL")!.n;
  return [
    { sport: "Basketball", programs, coaches, emails, loaded: programs > 0 && coaches > 0 },
    ...["Football", "Soccer", "Volleyball", "Baseball", "Softball", "Lacrosse"].map((sport) => ({ sport, programs: 0, coaches: 0, emails: 0, loaded: false })),
  ];
}

export const directoryReady = () => directoryCounts()[0].loaded;
export const directoryLine = () => {
  const d = directoryCounts()[0];
  return d.loaded ? { programs: d.programs, coaches: d.coaches, emails: d.emails } : null;
};
