/**
 * server.js — Boxing Media Analytics API
 * Deploys to Railway. Cron fires every 6 hours.
 */

require("dotenv").config();
const express  = require("express");
const cors     = require("cors");
const cron     = require("node-cron");
const { scrape, readLive } = require("./scraper-service");

const app  = express();
const PORT = process.env.PORT || 3001;

// Allow requests from your Vercel frontend
const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:3000",
  process.env.FRONTEND_URL, // set this in Railway to your Vercel URL
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // allow no-origin (curl/Postman) and listed origins
    if (!origin || ALLOWED_ORIGINS.some(o => origin.startsWith(o))) {
      cb(null, true);
    } else {
      cb(new Error(`CORS blocked: ${origin}`));
    }
  }
}));
app.use(express.json());

// ── scrape state ─────────────────────────────────────────────
let scrapeInProgress = false;
let lastError = null;

async function runScrape(source = "cron") {
  if (scrapeInProgress) {
    console.log(`[${new Date().toISOString()}] Already running (trigger: ${source}), skipping`);
    return;
  }
  scrapeInProgress = true;
  lastError = null;
  try {
    console.log(`[${new Date().toISOString()}] 🔄 Scrape triggered by: ${source}`);
    await scrape();
  } catch (err) {
    lastError = err.message;
    console.error(`[${new Date().toISOString()}] ❌ Scrape failed:`, err.message);
  } finally {
    scrapeInProgress = false;
  }
}

// ── cron: midnight, 6am, noon, 6pm London ────────────────────
cron.schedule("0 0,6,12,18 * * *", () => runScrape("cron"), {
  timezone: "Europe/London",
});
console.log("⏰  Cron: 00:00 / 06:00 / 12:00 / 18:00 Europe/London");

// ── routes ────────────────────────────────────────────────────

app.get("/", (req, res) => res.json({ service: "Boxing Media Analytics API", status: "ok" }));

app.get("/api/live", (req, res) => {
  const data = readLive();
  if (!data) return res.status(404).json({ error: "No data yet. Trigger a scrape.", hint: "POST /api/scrape/trigger" });
  res.json(data);
});

app.get("/api/status", (req, res) => {
  const data = readLive();
  const now  = new Date();
  const nextHour = [0,6,12,18].find(h => h > now.getHours()) ?? 24;
  const nextRun  = new Date(now);
  if (nextHour === 24) { nextRun.setDate(nextRun.getDate()+1); nextRun.setHours(0,0,0,0); }
  else                  { nextRun.setHours(nextHour,0,0,0); }

  res.json({
    status:        "ok",
    serverTime:    now.toISOString(),
    lastScrape:    data?.scrapedAt || null,
    nextScheduled: nextRun.toISOString(),
    inProgress:    scrapeInProgress,
    lastError,
    username:      process.env.IG_USERNAME || "not set",
  });
});

app.post("/api/scrape/trigger", (req, res) => {
  if (scrapeInProgress) return res.status(409).json({ error: "Already in progress" });
  res.json({ message: "Scrape started", timestamp: new Date().toISOString() });
  runScrape("manual");
});

app.get("/api/history",  (req, res) => { const d = readLive(); d ? res.json(d.history)      : res.status(404).json({ error: "No data" }); });
app.get("/api/content",  (req, res) => { const d = readLive(); d ? res.json(d.contentStats) : res.status(404).json({ error: "No data" }); });
app.get("/api/heatmap",  (req, res) => { const d = readLive(); d ? res.json(d.heatmap)      : res.status(404).json({ error: "No data" }); });

// ── start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🥊  API → http://localhost:${PORT}`);
  if (!readLive()) {
    console.log("📡  No data found — running initial scrape...");
    runScrape("boot");
  } else {
    console.log("✅  Existing data loaded from disk");
  }
});
