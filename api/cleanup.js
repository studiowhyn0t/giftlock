import { list, del } from "@vercel/blob";
import { TTL_MS } from "./_lib.js";

// Daily cron (vercel.json): deletes gifts and images older than 30 days.
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "auth" });
  const cutoff = Date.now() - TTL_MS;
  let removed = 0;
  for (const prefix of ["gift/", "img/"]) {
    let cursor;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      const old = page.blobs.filter((b) => new Date(b.uploadedAt).getTime() < cutoff).map((b) => b.url);
      if (old.length) { await del(old); removed += old.length; }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  res.setHeader("cache-control", "no-store");
  return res.status(200).json({ removed });
}
