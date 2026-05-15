# Boxing Media Dashboard — Deployment Guide
# GitHub → Railway (backend) + Vercel (frontend)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## STEP 1 — Get Your Apify Token (2 minutes)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Go to https://apify.com and log in
2. Click your profile icon (top right) → Settings
3. Click "API & Integrations" in the left sidebar
4. Under "Personal API tokens" → click "Create new token"
5. Name it "boxing-dashboard" → Create
6. COPY the token — you'll need it in Step 3

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## STEP 2 — Push to GitHub (3 minutes)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Open Terminal (Mac) or Command Prompt (Windows):

  # 1. Create the project folder
  mkdir boxing-dashboard
  cd boxing-dashboard

  # 2. Copy the backend and frontend folders into it
  #    (drag the folders you downloaded into boxing-dashboard/)

  # 3. Initialise git and push
  git init
  git add .
  git commit -m "initial commit"

Then on GitHub.com:
  - Click "+" → "New repository"
  - Name it: boxing-dashboard
  - Keep it Private (just for you)
  - Click "Create repository"
  - Follow the "push an existing repository" commands shown

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## STEP 3 — Deploy Backend to Railway (5 minutes)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Go to https://railway.app → Login with GitHub
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your boxing-dashboard repo
4. Railway will detect it — when prompted for the root directory, type: backend
5. Click "Deploy" — wait for the green tick

6. Now add your environment variables:
   - Click your service → "Variables" tab
   - Add these one by one:

     APIFY_TOKEN     → your token from Step 1
     IG_USERNAME     → your Instagram handle (no @)
     FRONTEND_URL    → leave blank for now (add after Step 4)

7. Once deployed, click "Settings" → copy your Railway URL
   It looks like: https://boxing-dashboard-api-production.up.railway.app
   SAVE THIS — you need it in Step 4

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## STEP 4 — Deploy Frontend to Vercel (3 minutes)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Go to https://vercel.com → Login with GitHub
2. Click "Add New" → "Project"
3. Import your boxing-dashboard repo
4. Set Root Directory to: frontend
5. Under "Environment Variables", add:

     VITE_API_URL    → your Railway URL from Step 3
                       e.g. https://boxing-dashboard-api-production.up.railway.app

6. Click "Deploy"
7. Vercel gives you a URL like: https://boxing-dashboard.vercel.app
   SAVE THIS — this is your dashboard URL

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## STEP 5 — Connect Frontend ↔ Backend (1 minute)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Back in Railway:
1. Go to your service → Variables
2. Set FRONTEND_URL to your Vercel URL
   e.g. https://boxing-dashboard.vercel.app
3. Click "Save" — Railway redeploys automatically

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## STEP 6 — Trigger Your First Scrape
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Open your Vercel URL in your browser
2. Click "↻" button (top right) → "Refresh Now"
3. Wait ~2 minutes for Apify to finish
4. The green LIVE dot will appear and real data loads

After this, it runs automatically every 6 hours.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## ADD TO HOME SCREEN (Mobile)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

iPhone:
  1. Open your Vercel URL in Safari
  2. Tap the Share icon (box with arrow)
  3. Scroll down → "Add to Home Screen"
  4. Tap "Add" — it appears like an app

Android:
  1. Open in Chrome
  2. Tap ⋮ menu → "Add to Home screen"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## COST SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Railway:   Free tier ($5 credit/month, plenty for this)
  Vercel:    Free tier (unlimited for personal projects)
  Apify:     Free tier (~$5 credit/month, ~4 runs/day fits easily)

  Total: £0/month until you scale up

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## TROUBLESHOOTING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Dashboard shows "DEMO DATA"
  → Check VITE_API_URL is set in Vercel env vars (no trailing slash)
  → Check Railway service is running (green dot in Railway dashboard)

Scrape fails with "Profile returned no data"
  → Double-check IG_USERNAME has no @ prefix
  → Instagram may be rate-limiting — wait 30 min and try again

CORS error in browser console
  → Make sure FRONTEND_URL in Railway matches your exact Vercel URL
  → Redeploy Railway after changing env vars

Railway service sleeping
  → Free tier sleeps after inactivity — upgrade to Starter ($5/mo) for 24/7
  → Or use a free uptime monitor like https://uptimerobot.com to ping it

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## YOUR URLS (fill in as you go)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Railway API:  _________________________________
  Vercel App:   _________________________________
  Apify Token:  (keep private, do not share)
