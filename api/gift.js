import { getMeta, send } from "./_lib.js";

// Public view of a gift: never includes the image URL or the target coordinates.
export default async function handler(req, res) {
  try {
    const g = await getMeta(String(req.query.id || ""));
    if (!g) return send(res, 404, { error: "not_found" });
    const { type, from, msg, n, text, hint, r } = g;
    return send(res, 200, { type, from, msg, n, text, hint, r });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "store" });
  }
}
