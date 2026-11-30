import { getMeta, send, body, norm, localMinutes, inWindow, haversine } from "./_lib.js";

// Checks the mission on the server and only then hands out the image URL.
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method" });
  const b = body(req);
  let g;
  try { g = await getMeta(String(b.id || "")); } catch (e) { console.error(e); return send(res, 500, { error: "store" }); }
  if (!g) return send(res, 404, { error: "not_found" });

  const pass = () => send(res, 200, { ok: true, img: g.img });
  const nope = (code, extra) => send(res, 200, { ok: false, code, ...extra });

  switch (g.type) {
    case "early": {
      const m = localMinutes(req, b.tz);
      return inWindow(m, g.start ?? 240, g.end ?? 540) ? pass() : nope("asleep");
    }
    case "tap":
      return Number(b.count) >= g.n ? pass() : nope("count");
    case "type":
      return norm(b.text) === g.text ? pass() : nope("text");
    case "place": {
      const lat = Number(b.lat), lng = Number(b.lng);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return nope("coords");
      const d = haversine(lat, lng, g.lat, g.lng);
      return d <= g.r ? pass() : nope("far", { dist: Math.round(d) });
    }
    default:
      return send(res, 400, { error: "type" });
  }
}
