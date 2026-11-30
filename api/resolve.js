import { send } from "./_lib.js";
import { findCoords } from "./_geo.js";

const UA = "GiftLocker/1.0 (+https://gift-locker.vercel.app)";
const ALLOWED = /(^|\.)(google\.[a-z.]+|goo\.gl|app\.goo\.gl|naver\.me|naver\.com|kakao\.com|kko\.to|kakaomap\.com|apple\.com|openstreetmap\.org)$/i;

async function grab(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(url, { redirect: "follow", signal: ctl.signal, headers: { "user-agent": UA, "accept-language": "ko,en;q=0.8" } });
    return { url: r.url, text: (await r.text()).slice(0, 600000) };
  } finally { clearTimeout(t); }
}

// Turn a shared map link into coordinates. Best effort: short links are followed,
// then the final URL and the page are scanned. Anything else falls back to a map pin in the UI.
export default async function handler(req, res) {
  const raw = String(req.query.u || "").trim().slice(0, 2000);
  const direct = findCoords(raw);
  if (direct) return send(res, 200, direct);
  const m = raw.match(/https?:\/\/[^\s"'<>]+/);
  if (!m) return send(res, 422, { error: "no_link" });
  let u;
  try { u = new URL(m[0]); } catch { return send(res, 422, { error: "no_link" }); }
  if (!ALLOWED.test(u.hostname)) return send(res, 422, { error: "unsupported" });
  try {
    const page = await grab(u.href);
    let hit = findCoords(page.url) || findCoords(page.text);
    if (!hit && /naver/.test(u.hostname + page.url)) {
      const id = (u.href + " " + page.url).match(/(?:place\/|pinId=)(\d{5,})/);
      if (id) hit = findCoords((await grab(`https://m.place.naver.com/place/${id[1]}/home`)).text);
    }
    return hit ? send(res, 200, hit) : send(res, 422, { error: "not_found" });
  } catch (e) {
    console.error(e);
    return send(res, 422, { error: "fetch" });
  }
}
