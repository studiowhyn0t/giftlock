import { send } from "./_lib.js";
import { findCoords } from "./_geo.js";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const ALLOWED = /(^|\.)(google\.[a-z.]+|goo\.gl|app\.goo\.gl|naver\.me|naver\.com|kakao\.com|kko\.to|kakaomap\.com|apple\.com|openstreetmap\.org)$/i;

async function grab(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(url, { redirect: "follow", signal: ctl.signal, headers: { "user-agent": UA, "accept-language": "ko,en;q=0.8" } });
    const text = (await r.text()).slice(0, 600000);
    return { url: r.url, text };
  } finally { clearTimeout(t); }
}

// Turn a shared map link into coordinates. Best effort: short links are followed, then the URL and page are scanned.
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
    if (req.query.debug === "gl7") {
      const nvId = page.url.match(/place\/(\d{5,})/), out = { final: page.url, len: page.text.length, head: page.text.slice(0, 300) };
      if (nvId) { const p = await grab(`https://m.place.naver.com/place/${nvId[1]}/home`); out.m = { url: p.url, len: p.text.length, xy: (p.text.match(/"[xy]"\s*:\s*"?[\d.]+/g) || []).slice(0, 6), coord: findCoords(p.text) }; }
      const kk = page.url.match(/kakao\.com\/(?:m\/)?(\d{5,})/);
      if (kk) { const p = await grab(`https://place.map.kakao.com/m/${kk[1]}`); out.k = { url: p.url, len: p.text.length, head: p.text.slice(0, 300), coord: findCoords(p.text) }; }
      return send(res, 200, out);
    }
    let hit = findCoords(page.url) || findCoords(page.text);
    // Naver place pages keep coordinates on the mobile place page.
    const nv = !hit && /naver/.test(page.url) && page.url.match(/place\/(\d{5,})/);
    if (nv) { const p = await grab(`https://m.place.naver.com/place/${nv[1]}/home`); hit = findCoords(p.text); }
    // Kakao place pages: try the mobile page too.
    const kk = !hit && /kakao/.test(page.url) && page.url.match(/kakao\.com\/(?:m\/)?(\d{5,})/);
    if (kk) { const p = await grab(`https://place.map.kakao.com/m/${kk[1]}`); hit = findCoords(p.text); }
    return hit ? send(res, 200, hit) : send(res, 422, { error: "not_found" });
  } catch (e) {
    console.error(e);
    return send(res, 422, { error: "fetch" });
  }
}
