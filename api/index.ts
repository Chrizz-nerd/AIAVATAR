import express from "express";
import { teachRouter } from "../server/routes/teach.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json());

// Best-effort protection per warm instance. Speech requests occur more often than lessons.
const windows = new Map<string, { until: number; count: number }>();
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.sendStatus(405);
  if (!req.is("application/json")) return res.sendStatus(415);
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) return res.sendStatus(400);
  const speech = req.path === "/tts";
  const ip = process.env.VERCEL ? req.get("x-vercel-forwarded-for") || req.ip : req.ip;
  const key = String(ip) + (speech ? ":speech" : ":lesson");
  const now = Date.now();
  let entry = windows.get(key);
  if (!entry || entry.until <= now) {
    if (windows.size >= 4096) windows.delete(windows.keys().next().value);
    entry = { until: now + 60000, count: 0 };
    windows.set(key, entry);
  }
  if (++entry.count > (speech ? 120 : 20)) {
    res.setHeader("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
    return res.status(429).json({ error: "Too many requests. Please try again shortly." });
  }
  next();
}, teachRouter);

export default app;
