// Pull a WGS84 coordinate out of a map URL or page text (Google, Naver, Kakao, Apple, OSM).
const inKR = (lat, lng) => lat > 32 && lat < 39.5 && lng > 124 && lng < 132;
const ok = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

function fromMercator(x, y) {
  const lng = (x / 6378137) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * (180 / Math.PI);
  return [lat, lng];
}

export function findCoords(raw) {
  if (!raw) return null;
  let s = String(raw);
  try { s = decodeURIComponent(s.replace(/\+/g, " ")); } catch {}
  const N = "(-?\\d{1,3}\\.\\d{3,})";
  const tries = [
    // Google place pin
    [new RegExp(`!3d${N}!4d${N}`), (a, b) => [a, b]],
    // Kakao link/map/name,lat,lng
    [new RegExp(`kakao\\.com/link/(?:map|to|roadview)/[^,]*,${N},${N}`), (a, b) => [a, b]],
    // query params
    [new RegExp(`[?&](?:q|query|ll|center|destination|daddr|sll|coordinate)=(?:loc:)?${N}\\s*,\\s*${N}`, "i"), (a, b) => [a, b]],
    [new RegExp(`[?&]lat=${N}&(?:amp;)?(?:lng|lon)=${N}`, "i"), (a, b) => [a, b]],
    [new RegExp(`[?&](?:lng|lon)=${N}&(?:amp;)?lat=${N}`, "i"), (a, b) => [b, a]],
    // Naver c=lng,lat
    [new RegExp(`[?&]c=${N},${N}`), (a, b) => (inKR(b, a) ? [b, a] : [a, b])],
    // Google @lat,lng
    [new RegExp(`@${N},${N}`), (a, b) => [a, b]],
    // OSM #map=z/lat/lng
    [new RegExp(`#map=\\d+/${N}/${N}`), (a, b) => [a, b]],
    // JSON in page bodies
    [new RegExp(`"(?:lat|latitude)"\\s*:\\s*"?${N}"?\\s*,\\s*"(?:lng|lon|longitude)"\\s*:\\s*"?${N}`, "i"), (a, b) => [a, b]],
    [new RegExp(`"(?:lng|lon|longitude)"\\s*:\\s*"?${N}"?\\s*,\\s*"(?:lat|latitude)"\\s*:\\s*"?${N}`, "i"), (a, b) => [b, a]],
    [new RegExp(`"x"\\s*:\\s*"?${N}"?\\s*,\\s*"y"\\s*:\\s*"?${N}`), (a, b) => (inKR(b, a) ? [b, a] : null)],
    [new RegExp(`place:location:latitude"\\s+content="${N}"[\\s\\S]{0,200}?place:location:longitude"\\s+content="${N}`), (a, b) => [a, b]],
    [new RegExp(`center=${N}(?:,|%2C)${N}`, "i"), (a, b) => [a, b]],
    [new RegExp(`^\\s*${N}\\s*,\\s*${N}\\s*$`), (a, b) => [a, b]],
  ];
  for (const [re, map] of tries) {
    const m = re.exec(s);
    if (!m) continue;
    const r = map(parseFloat(m[1]), parseFloat(m[2]));
    if (r && ok(r[0], r[1])) return { lat: +r[0].toFixed(6), lng: +r[1].toFixed(6) };
  }
  // Naver c= in web-mercator metres
  const m = /[?&]c=(1[34]\d{6}(?:\.\d+)?),(4\d{6}(?:\.\d+)?)/.exec(s);
  if (m) { const [lat, lng] = fromMercator(+m[1], +m[2]); if (ok(lat, lng)) return { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }; }
  return null;
}
