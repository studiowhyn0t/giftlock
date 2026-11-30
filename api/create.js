import { put } from "@vercel/blob";
import { rand, send, body, norm, metaPath, NEW_ID_LEN, bumpCount } from "./_lib.js";

const TYPES = ["early", "tap", "type"];

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method" });
  const b = body(req);
  if (!TYPES.includes(b.type)) return send(res, 400, { error: "type" });

  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(b.img || "");
  if (!m) return send(res, 400, { error: "img" });
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 1_600_000) return send(res, 413, { error: "too_big" });

  const meta = { type: b.type, from: norm(b.from).slice(0, 20), msg: norm(b.msg).slice(0, 80), created: Date.now() };
  if (b.type === "early") {
    const mins = (v, d) => { const n = parseInt(v, 10); return Number.isInteger(n) && n >= 0 && n < 1440 ? n : d; };
    meta.start = mins(b.start, 300);
    meta.end = mins(b.end, 540);
    if (meta.start === meta.end) return send(res, 400, { error: "time" });
  } else if (b.type === "tap") {
    meta.n = Math.max(1, Math.min(99999, parseInt(b.n, 10) || 0));
  } else if (b.type === "type") {
    meta.text = norm(b.text).slice(0, 500);
    if (meta.text.length < 2) return send(res, 400, { error: "text" });
  }

  try {
    const id = rand(NEW_ID_LEN);
    const img = await put(`img/${id}-${rand(24)}.${m[1] === "jpeg" ? "jpg" : m[1]}`, buf, {
      access: "public", contentType: `image/${m[1]}`, addRandomSuffix: false,
    });
    meta.img = img.url;
    await put(metaPath(id), JSON.stringify(meta), {
      access: "public", contentType: "application/json", addRandomSuffix: false,
    });
    try { await bumpCount(); } catch (e) { console.error(e); }
    return send(res, 200, { id });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "store" });
  }
}
