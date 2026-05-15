/**
 * scraper-service.js
 * Apify Instagram scraper pipeline — Boxing Media Dashboard
 */

const { ApifyClient } = require("apify-client");
const fs   = require("fs");
const path = require("path");

// Railway gives you a writable /tmp directory
const DATA_DIR  = process.env.DATA_DIR || path.join("/tmp", "boxing-data");
const SNAP_FILE = path.join(DATA_DIR, "snapshots.json");
const LIVE_FILE = path.join(DATA_DIR, "live.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ── helpers ──────────────────────────────────────────────────
function loadSnapshots() {
  try { return JSON.parse(fs.readFileSync(SNAP_FILE, "utf8")); }
  catch { return []; }
}

function saveSnapshots(snaps) {
  fs.writeFileSync(SNAP_FILE, JSON.stringify(snaps.slice(-360), null, 2));
}

function saveLive(data) {
  fs.writeFileSync(LIVE_FILE, JSON.stringify(data, null, 2));
}

function readLive() {
  try { return JSON.parse(fs.readFileSync(LIVE_FILE, "utf8")); }
  catch { return null; }
}

function classify(post) {
  const cap  = (post.caption || "").toLowerCase();
  const type = post.type || "";
  if (type === "Video" && post.videoViewCount > 0)    return "Reel";
  if (type === "Sidecar")                             return "Carousel";
  if (/preview|vs\.|fight|bout|card/i.test(cap))      return "Fight Preview";
  if (/breakdown|analysis|how|explained/i.test(cap))  return "Breakdown";
  if (/😂|lol|meme|comedy/i.test(cap))                return "Meme";
  if (/infograph|stats|record|history/i.test(cap))    return "Infographic";
  if (/highlight|ko|knockout|best/i.test(cap))        return "Highlight Reel";
  if (/poll|vote|who wins/i.test(cap))                return "Poll";
  return "Other";
}

// ── main scrape ──────────────────────────────────────────────
async function scrape() {
  const token    = process.env.APIFY_TOKEN;
  const username = process.env.IG_USERNAME;

  if (!token || !username) {
    throw new Error("Missing APIFY_TOKEN or IG_USERNAME environment variables");
  }

  console.log(`[${new Date().toISOString()}] 🥊 Scraping @${username}`);
  const client = new ApifyClient({ token });

  // ── Profile ────────────────────────────────────────────────
  const profileRun = await client.actor("apify/instagram-profile-scraper").call({
    usernames: [username],
    resultsType: "details",
  });
  const profileItems = await client.dataset(profileRun.defaultDatasetId).listItems();
  const profile = profileItems.items[0];
  if (!profile) throw new Error("Profile scrape returned no data — check IG_USERNAME");

  // ── Posts (last 50) ────────────────────────────────────────
  const postsRun = await client.actor("apify/instagram-scraper").call({
    directUrls: [`https://www.instagram.com/${username}/`],
    resultsType: "posts",
    resultsLimit: 12,
  });
  const postsItems = await client.dataset(postsRun.defaultDatasetId).listItems();
  const posts = postsItems.items;

  // ── Enrich posts ───────────────────────────────────────────
  const enriched = posts.map(p => {
    const eng = profile.followersCount > 0
      ? +(((p.likesCount||0) + (p.commentsCount||0)) / profile.followersCount * 100).toFixed(2)
      : 0;
    return {
      id:        p.id || p.shortCode,
      shortCode: p.shortCode,
      timestamp: p.timestamp,
      type:      classify(p),
      mediaType: p.type,
      likes:     p.likesCount    || 0,
      comments:  p.commentsCount || 0,
      caption:   (p.caption || "").slice(0, 120),
      hour:      new Date(p.timestamp).getHours(),
      day:       ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(p.timestamp).getDay()],
      engRate:   eng,
    };
  });

  // ── Content stats ──────────────────────────────────────────
  const byType = {};
  enriched.forEach(p => {
    if (!byType[p.type]) byType[p.type] = { likes:[], comments:[], engRates:[], posts:0 };
    byType[p.type].likes.push(p.likes);
    byType[p.type].comments.push(p.comments);
    byType[p.type].engRates.push(p.engRate);
    byType[p.type].posts++;
  });

  const contentStats = Object.entries(byType).map(([type, d]) => ({
    type,
    posts:       d.posts,
    avgLikes:    Math.round(d.likes.reduce((a,b)=>a+b,0)/d.likes.length),
    avgComments: Math.round(d.comments.reduce((a,b)=>a+b,0)/d.comments.length),
    engRate:     +(d.engRates.reduce((a,b)=>a+b,0)/d.engRates.length).toFixed(2),
  })).sort((a,b) => b.engRate - a.engRate);

  // ── Heatmap ────────────────────────────────────────────────
  const DAYS  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const HOURS = Array.from({length:24},(_,i)=>i);
  const heatmap = {};
  DAYS.forEach(d => { heatmap[d] = {}; HOURS.forEach(h => { heatmap[d][h] = { total:0, count:0 }; }); });

  enriched.forEach(p => {
    if (heatmap[p.day]?.[p.hour] !== undefined) {
      heatmap[p.day][p.hour].total += p.engRate;
      heatmap[p.day][p.hour].count += 1;
    }
  });

  let maxScore = 0;
  DAYS.forEach(d => HOURS.forEach(h => {
    const cell = heatmap[d][h];
    const score = cell.count > 0 ? cell.total / cell.count : 0;
    heatmap[d][h] = score;
    if (score > maxScore) maxScore = score;
  }));
  if (maxScore > 0) {
    DAYS.forEach(d => HOURS.forEach(h => {
      heatmap[d][h] = Math.round((heatmap[d][h] / maxScore) * 100);
    }));
  }

  // ── Snapshot ───────────────────────────────────────────────
  const snapshot = {
    ts:          new Date().toISOString(),
    date:        new Date().toLocaleDateString("en-GB", { day:"2-digit", month:"short" }),
    followers:   profile.followersCount,
    avgEngRate:  enriched.length
                   ? +(enriched.reduce((a,p)=>a+p.engRate,0)/enriched.length).toFixed(2)
                   : 0,
    avgLikes:    enriched.length
                   ? Math.round(enriched.reduce((a,p)=>a+p.likes,0)/enriched.length)
                   : 0,
    avgComments: enriched.length
                   ? Math.round(enriched.reduce((a,p)=>a+p.comments,0)/enriched.length)
                   : 0,
  };

  const snapshots = loadSnapshots();
  snapshots.push(snapshot);
  saveSnapshots(snapshots);

  // ── WoW deltas ─────────────────────────────────────────────
  const weekAgo  = snapshots.length >= 29 ? snapshots[snapshots.length - 29] : null;
  const deltaWoW = (curr, old, key) =>
    old && old[key] ? +((curr - old[key]) / old[key] * 100).toFixed(1) : 0;

  // ── Top post ───────────────────────────────────────────────
  const topPost = [...enriched].sort((a,b) => b.engRate - a.engRate)[0];

  // ── Save live.json ─────────────────────────────────────────
  const live = {
    scrapedAt: new Date().toISOString(),
    profile: {
      username:   profile.username,
      fullName:   profile.fullName,
      bio:        profile.biography,
      followers:  profile.followersCount,
      following:  profile.followsCount,
      totalPosts: profile.postsCount,
      verified:   profile.verified || false,
    },
    metrics: {
      followers:    profile.followersCount,
      followersWoW: deltaWoW(profile.followersCount, weekAgo, "followers"),
      engRate:      snapshot.avgEngRate,
      engWoW:       deltaWoW(snapshot.avgEngRate, weekAgo, "avgEngRate"),
      avgLikes:     snapshot.avgLikes,
      avgComments:  snapshot.avgComments,
      topPost: topPost ? {
        caption:  topPost.caption,
        engRate:  topPost.engRate + "%",
        likes:    topPost.likes,
        comments: topPost.comments,
        url:      `https://www.instagram.com/p/${topPost.shortCode}/`,
      } : null,
    },
    contentStats,
    heatmap,
    recentPosts: enriched.slice(0, 20),
    history: snapshots.slice(-120).map(s => ({ date: s.date, followers: s.followers })),
  };

  saveLive(live);
  console.log(`[${new Date().toISOString()}] ✅ Done — ${profile.followersCount} followers, ${enriched.length} posts`);
  return live;
}

module.exports = { scrape, readLive };
