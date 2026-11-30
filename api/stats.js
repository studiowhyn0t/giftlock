import { readCount } from "./_lib.js";

// Number of gifts ever locked. Cached at the edge for 5 minutes.
export default async function handler(req, res) {
  let n = 0;
  try { n = await readCount(); } catch (e) { console.error(e); }
  res.setHeader("cache-control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).json({ n });
}
