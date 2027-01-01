import "server-only";
import type { User } from "./auth";
import { env } from "./env";

/** The person who runs this site, named by TAPD_OWNER_EMAIL. Nobody is until that's set. */
export const isOwner = (u: Pick<User, "email"> | null | undefined) => {
  const own = (env("OWNER_EMAIL") ?? "").trim().toLowerCase();
  return !!own && u?.email.toLowerCase() === own;
};
