import { getMeta, expired, send } from "./_lib.js";

// Public view of a gift: never includes the image URL or the target coordinates.
export default async function handler(req, res) {
  try {
    const g = await getMeta(String(req.query.id || ""));
    if (!g) return send(res, 404, { error: "not_found" });
  if (expired(g)) return send(res, 410, { error: "expired" });
    const { type, from, msg, n, text, enc } = g;
    const start = g.start ?? 240, end = g.end ?? 540;
    return send(res, 200, { type, from, msg, n, text, enc, ...(type === "early" ? { start, end } : {}) });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "store" });
  }
}
