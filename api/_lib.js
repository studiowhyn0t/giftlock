import { head, list, put } from "@vercel/blob";
import { randomBytes, createHmac } from "node:crypto";

const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
export const rand = (n) => Array.from(randomBytes(n), (b) => ALPHA[b % 32]).join("");
export const ID_RE = /^[a-z0-9]{6,20}$/;
export const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
export const TTL_DAYS = 30;
export const TTL_MS = TTL_DAYS * 864e5;

export function send(res, code, obj) {
  res.setHeader("cache-control", "no-store");
  res.status(code).json(obj);
}

export function body(req) {
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body || {};
}

// New gifts: gift/<id>-<hmac>.json. The server can compute the path without a
// list() call (an expensive Blob operation), and nobody else can guess it.
const KEY = () => process.env.GIFT_SECRET || process.env.BLOB_READ_WRITE_TOKEN || "";
export const metaPath = (id) => `gift/${id}-${createHmac("sha256", KEY()).update(id).digest("hex").slice(0, 32)}.json`;
const storeBase = () => {
  const id = (process.env.BLOB_READ_WRITE_TOKEN || "").split("_")[3];
  return id ? `https://${id.toLowerCase()}.public.blob.vercel-storage.com/` : null;
};
export const NEW_ID_LEN = 11;

export async function getMeta(id) {
  if (!ID_RE.test(id || "")) return null;
  if (id.length === NEW_ID_LEN) {
    const path = metaPath(id), base = storeBase();
    let url = base && base + path;
    let r = url ? await fetch(url) : null;
    if (!r || !r.ok) {
      // Fallback if the store URL guess is off: head() is a cheap Blob operation.
      try { url = (await head(path)).url; } catch { return null; }
      r = await fetch(url);
    }
    return r.ok ? r.json() : null;
  }
  // Older gifts (10-char ids) used a random suffix and need list().
  if (id.length !== 10) return null;
  const { blobs } = await list({ prefix: `gift/${id}-`, limit: 1 });
  if (!blobs.length) return null;
  const r = await fetch(blobs[0].url, { cache: "no-store" });
  return r.ok ? r.json() : null;
}

export const expired = (g) => !!g.created && Date.now() - g.created > TTL_MS;

// The recipient's local minute of day, from Vercel's IP timezone header (falls back to the browser's zone).
export function localMinutes(req, fallbackTz) {
  const zones = [req.headers["x-vercel-ip-timezone"], fallbackTz, "Asia/Seoul"];
  for (const timeZone of zones) {
    if (!timeZone) continue;
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
      const get = (t) => parseInt(parts.find((p) => p.type === t).value, 10);
      return (get("hour") % 24) * 60 + get("minute");
    } catch {}
  }
  const d = new Date();
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export const inWindow = (m, start, end) => (start < end ? m >= start && m < end : m >= start || m < end);

// Running total of gifts created. Best effort: concurrent creates can drop an increment.
const COUNT = "stats/count.json";
export async function readCount() {
  const base = storeBase();
  let r = base ? await fetch(base + COUNT, { cache: "no-store" }) : null;
  if (!r || !r.ok) {
    try { r = await fetch((await head(COUNT)).url, { cache: "no-store" }); } catch { return 0; }
  }
  if (!r.ok) return 0;
  const j = await r.json().catch(() => ({}));
  return Number(j.n) || 0;
}
export async function bumpCount() {
  const n = (await readCount()) + 1;
  await put(COUNT, JSON.stringify({ n }), {
    access: "public", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60,
  });
  return n;
}
