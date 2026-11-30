import { getMeta, send, body, norm, localHour, haversine } from "./_lib.js";

// Checks the mission on the server and only then hands out the image URL.
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method" });
  const b = body(req);
  let g;
  try { g = await getMeta(String(b.id || "")); } catch (e) { console.error(e); return send(res, 500, { error: "store" }); }
  if (!g) return send(res, 404, { error: "not_found" });

  const pass = () => send(res, 200, { ok: true, img: g.img });
  const nope = (extra) => send(res, 200, { ok: false, ...extra });

  switch (g.type) {
    case "early": {
      const h = localHour(req, b.tz);
      return h >= 4 && h < 9 ? pass() : nope({ msg: "아직 새가 자고 있어요. 아침 4시~9시에 다시 와 주세요." });
    }
    case "tap":
      return Number(b.count) >= g.n ? pass() : nope({ msg: "아직 덜 두드렸어요." });
    case "type":
      return norm(b.text) === g.text ? pass() : nope({ msg: "문장이 조금 달라요." });
    case "place": {
      const lat = Number(b.lat), lng = Number(b.lng);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return nope({ msg: "좌표를 확인해 주세요." });
      const d = haversine(lat, lng, g.lat, g.lng);
      return d <= g.r ? pass() : nope({ dist: Math.round(d) });
    }
    default:
      return send(res, 400, { error: "type" });
  }
}
