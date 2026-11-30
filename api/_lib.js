import { list } from "@vercel/blob";
import { randomBytes } from "node:crypto";

const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
export const rand = (n) => Array.from(randomBytes(n), (b) => ALPHA[b % 32]).join("");
export const ID_RE = /^[a-z0-9]{6,20}$/;
export const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export function send(res, code, obj) {
  res.setHeader("cache-control", "no-store");
  res.status(code).json(obj);
}

export function body(req) {
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body || {};
}

// Gift metadata lives at gift/<id>-<secret>.json, so its URL can't be guessed.
export async function getMeta(id) {
  if (!ID_RE.test(id || "")) return null;
  const { blobs } = await list({ prefix: `gift/${id}-`, limit: 1 });
  if (!blobs.length) return null;
  const r = await fetch(blobs[0].url, { cache: "no-store" });
  return r.ok ? r.json() : null;
}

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

export function haversine(a, b, c, d) {
  const R = 6371000, r = (x) => (x * Math.PI) / 180;
  const x = r(c - a), y = r(d - b);
  const h = Math.sin(x / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const inWindow = (m, start, end) => (start < end ? m >= start && m < end : m >= start || m < end);
