// Vercel serverless function: tiny document store for Bills on Time (OTB).
// Storage: Upstash Redis over its REST API (no npm dependencies).
// Env vars:
//   APP_PASSWORD                         access key the team types on the sign-in screen (required)
//   KV_REST_API_URL / KV_REST_API_TOKEN  set automatically by the Upstash Redis integration on Vercel
//   (or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)
import { timingSafeEqual, createHash } from "node:crypto";

const COLLECTIONS = ["suppliers", "payments", "entries", "config"];
const PREFIX = "otb:";
const ID_RE = /^[A-Za-z0-9_\-.~:@+]{1,200}$/;
const MAX_DOC_BYTES = 64 * 1024;

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(commands) {
  const r = await fetch(REDIS_URL.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + REDIS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error("Redis HTTP " + r.status);
  const out = await r.json();
  for (const item of out) if (item.error) throw new Error("Redis: " + item.error);
  return out.map((item) => item.result);
}

function sameKey(given, expected) {
  // hash both so lengths match and the comparison is constant-time
  const a = createHash("sha256").update(String(given || "")).digest();
  const b = createHash("sha256").update(String(expected)).digest();
  return timingSafeEqual(a, b);
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.APP_PASSWORD) return res.status(500).json({ error: "APP_PASSWORD is not set on the server" });
  if (!REDIS_URL || !REDIS_TOKEN) return res.status(500).json({ error: "Redis is not configured (connect Upstash Redis in Vercel)" });
  if (!sameKey(req.headers["x-otb-key"], process.env.APP_PASSWORD)) return res.status(401).json({ error: "unauthorized" });

  try {
    if (req.method === "GET") {
      const results = await redis(COLLECTIONS.map((c) => ["HGETALL", PREFIX + c]));
      const data = {};
      COLLECTIONS.forEach((c, i) => {
        const flat = results[i] || [];
        const docs = {};
        for (let j = 0; j < flat.length; j += 2) {
          try { docs[flat[j]] = JSON.parse(flat[j + 1]); } catch { /* skip corrupt entry */ }
        }
        data[c] = docs;
      });
      return res.status(200).json(data);
    }

    if (req.method === "POST") {
      const { op, collection, id, data } = await readBody(req);
      if (!COLLECTIONS.includes(collection) || !ID_RE.test(String(id || ""))) return res.status(400).json({ error: "bad collection or id" });
      if (op === "set") {
        if (!data || typeof data !== "object" || Array.isArray(data)) return res.status(400).json({ error: "data must be an object" });
        const json = JSON.stringify(data);
        if (Buffer.byteLength(json) > MAX_DOC_BYTES) return res.status(413).json({ error: "document too large" });
        await redis([["HSET", PREFIX + collection, id, json]]);
        return res.status(200).json({ ok: true });
      }
      if (op === "delete") {
        await redis([["HDEL", PREFIX + collection, id]]);
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "op must be set or delete" });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: "storage error" });
  }
}
