// Authors who opted out (devnet: an operator-kept list in OPTED_OUT_HANDLES, comma-separated).
// Their claims are hidden from the app and the tag bot won't create new ones.
const list = () => new Set((process.env.OPTED_OUT_HANDLES ?? "").split(",").map((h) => h.trim().replace(/^@/, "").toLowerCase()).filter(Boolean));
export const isOptedOut = (handle: string) => list().has(handle.toLowerCase());
