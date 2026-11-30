import { put } from "@vercel/blob";
import { rand, send, body, norm } from "./_lib.js";

const TYPES = ["early", "tap", "place", "type"];

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method" });
  const b = body(req);
  if (!TYPES.includes(b.type)) return send(res, 400, { error: "type" });

  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(b.img || "");
  if (!m) return send(res, 400, { error: "img" });
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 3_200_000) return send(res, 413, { error: "too_big" });

  const meta = { type: b.type, from: norm(b.from).slice(0, 20), msg: norm(b.msg).slice(0, 80), created: Date.now() };
  if (b.type === "early") {
    const mins = (v, d) => { const n = parseInt(v, 10); return Number.isInteger(n) && n >= 0 && n < 1440 ? n : d; };
    meta.start = mins(b.start, 300);
    meta.end = mins(b.end, 540);
    if (meta.start === meta.end) return send(res, 400, { error: "time" });
  } else if (b.type === "tap") {
    meta.n = Math.max(1, Math.min(99999, parseInt(b.n, 10) || 0));
  } else if (b.type === "type") {
    meta.text = norm(b.text).slice(0, 200);
    if (meta.text.length < 2) return send(res, 400, { error: "text" });
  } else if (b.type === "place") {
    const lat = Number(b.lat), lng = Number(b.lng);
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return send(res, 400, { error: "place" });
    Object.assign(meta, { lat, lng, r: [100, 300, 1000].includes(+b.r) ? +b.r : 300, hint: norm(b.hint).slice(0, 60) });
  }

  try {
    const id = rand(10);
    const img = await put(`img/${id}-${rand(24)}.${m[1] === "jpeg" ? "jpg" : m[1]}`, buf, {
      access: "public", contentType: `image/${m[1]}`, addRandomSuffix: false,
    });
    meta.img = img.url;
    await put(`gift/${id}-${rand(24)}.json`, JSON.stringify(meta), {
      access: "public", contentType: "application/json", addRandomSuffix: false,
    });
    return send(res, 200, { id });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "store" });
  }
}
