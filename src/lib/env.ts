/** Reads TAPD_<name>, or the older BUZZERCLIP_<name> if only that is set. */
export const env = (name: string) => process.env[`TAPD_${name}`] || process.env[`BUZZERCLIP_${name}`];
