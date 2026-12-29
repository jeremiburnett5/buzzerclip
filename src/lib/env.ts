/** Reads TAPD_<name>, or the older BUZZERCLIP_<name> if only that is set. */
export const env = (name: string) => process.env[`TAPD_${name}`] || process.env[`BUZZERCLIP_${name}`];

/** Lets the signed-in person export and write to colleges without a plan, for trying things out. Never works in a production build. */
export const devUnlock = () => process.env.NODE_ENV !== "production" && /^(1|true|yes|on)$/i.test((env("DEV_UNLOCK") ?? "").trim());

/** True on the public view-only demo. READ_ONLY_DEMO wins when it is set. */
export const demo = () => {
  const v = process.env.READ_ONLY_DEMO;
  return v ? /^(1|true|yes|on)$/i.test(v.trim()) : !!env("DEMO");
};

/** A setting that is a number, 0 or more. Anything else gives `otherwise`. */
export const envNumber = (name: string, otherwise: number) => {
  const v = env(name)?.trim(), n = Number(v);
  return v && Number.isFinite(n) && n >= 0 ? n : otherwise;
};
