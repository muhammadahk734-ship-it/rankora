---
title: Rankora
emoji: 📈
colorFrom: purple
colorTo: indigo
sdk: docker
app_port: 8787
pinned: false
short_description: SEO analyzer, keyword research and content optimizer
---

# Rankora — SEO Analyzer, Keyword Research & Content Optimizer

A full-stack SEO workspace: a premium marketing site with a 3D hero, plus a working app.

## Features
- **Site Audit** (`/app/audit`) — fetches any public URL server-side and runs 27 weighted checks (meta, content, links, technical, social, performance) with a 0–100 score, per-category scores, heading outline, top terms, snippet preview, robots.txt/sitemap detection, and PDF/JSON export.
- **Google PageSpeed Insights** — every live audit also runs Google's Lighthouse test (mobile and desktop): Performance, SEO, Accessibility and Best-practices scores, real-user Core Web Vitals (last 28 days), lab metrics, top speed opportunities and the page screenshot.
- **Keyword Research** (`/app/keywords`) — expands a seed via live autocomplete (Google → DuckDuckGo fallback → offline pattern expansion), classifies intent, estimates interest/difficulty/opportunity, clusters topics, extracts questions, saves keywords, exports CSV.
- **Content Optimizer** (`/app/content`) — live scoring of drafts: Flesch readability, keyword placement and density, sentence length, passive voice, transitions, subheading cadence. Autosaves.
- **SERP Preview** (`/app/serp`) — pixel-width title/description checks, desktop/mobile Google preview, social card preview, ready-to-copy meta/OG/Twitter tags.
- **Accounts** — sign up, log in, email confirmation, forgot/reset password and optional Google sign-in (Supabase Auth); the app is protected when accounts are on.
- **Overview & Reports** — score trend chart, audit history with category breakdowns, saved keywords and drafts (stored in localStorage).

## Project structure
- `src/` — React app (marketing site and the `/app` workspace)
- `server/app.ts` — Express API routes; `server/index.ts` runs it as a normal Node server
- `api/index.ts` — the same API as a Vercel function
- `server/audit.ts`, `keywords.ts`, `pagespeed.ts` — the analysis engines

## Stack
React 19 + Vite + Tailwind v4 + Framer Motion + React Three Fiber (3D) · Express 5 + Cheerio API.

## Run
```bash
npm install
npm run dev        # web on :5173, API on :8787 (proxied at /api)
npm run build && npm start   # production: one server on $PORT (default 8787)
```

## Deploy free on Vercel
1. Sign in at vercel.com with GitHub → **Add New → Project** → import this repository.
2. Leave the settings as they are (`vercel.json` sets the build, output folder and routes) → **Deploy**.
3. Optional: Project → Settings → **Environment Variables** → add `PAGESPEED_API_KEY`, then redeploy.

How it works on Vercel: the Vite build in `dist/` is served as static files, and every `/api/*` request runs the Express app in `api/index.ts` as a serverless function (up to 60 seconds, enough for PageSpeed tests). Every push to `main` redeploys automatically.

## Deploy free on Hugging Face Spaces (no credit card)
1. Create a free account at huggingface.co → **New Space** → name it `rankora`, SDK **Docker**, template **Blank**, hardware **CPU basic (free)**.
2. Hugging Face → Settings → **Access Tokens** → create a token with **Write** access.
3. In this GitHub repo → Settings → **Secrets and variables → Actions**:
   - **Secrets** tab → New secret `HF_TOKEN` = your token.
   - **Variables** tab → New variable `HF_SPACE` = `your-hf-username/rankora`.
4. GitHub → **Actions** → *Deploy to Hugging Face* → **Run workflow**. Every later push to `main` redeploys automatically.
5. Optional: in the Space → Settings → **Variables and secrets** → New secret `PAGESPEED_API_KEY`.

Your app runs at `https://your-hf-username-rankora.hf.space`. Free Spaces sleep after about 48 hours without visitors and wake on the next visit.

## Deploy free on Render
1. Push this folder to a GitHub repository.
2. Sign in at render.com with GitHub → **New → Blueprint** → pick the repository. Render reads `render.yaml` and creates a free web service.
3. When asked, paste your `PAGESPEED_API_KEY` (optional), then **Apply**. The first build takes a few minutes.
4. Your app is live at `https://rankora-xxxx.onrender.com`. Every push to `main` redeploys automatically.

Free services sleep after about 15 minutes without visitors; the next visit wakes them in under a minute. Open the link once before showing it.

Other hosts: the included `Dockerfile` runs on Railway, Fly.io, Koyeb or any VPS (`docker build -t rankora . && docker run -p 8787:8787 rankora`).

## Rank Tracker
Track where your domain ranks for a list of keywords and keep a history: visibility score, average position, top 3 / top 10, movement, position distribution, a visibility trend and per-keyword position charts with the top 10 results.
- **Google results (recommended):** create a free key at serper.dev (2,500 searches, no card) and add `SERPER_API_KEY` in Vercel → Settings → Environment Variables, then redeploy.
- **Without a key:** positions come from DuckDuckGo’s results (no key needed). They differ from Google’s and the free source can rate-limit, so treat them as approximate.
- Each check uses one of the plan’s daily rank checks (Starter 10, Pro 300, Agency 1,500). History is saved per account in the browser.

## Plans, free trial & checkout
- Every new account gets **3 days of full Pro** (no card). After that it moves to **Starter** (3 audits, 5 keyword searches a day, 50 ideas per search, no PageSpeed) unless it upgrades.
- **Plan & usage** (`/app/billing`) shows the trial countdown, today’s usage bars (reset at midnight), plans and billing history.
- **Checkout** (`/checkout?plan=pro&billing=yearly`) has a 3D scene, a 3D card that tilts and flips, and a card form. It runs in **test mode**: only public test cards work (`4242 4242 4242 4242`, any future date, any CVC; `4000 0000 0000 0002` shows a decline). Card details never leave the browser and real cards are refused. To take real money, connect a payment processor such as Stripe.
- With the Supabase database connected (below), plans, trials, usage and invoices are stored in Postgres and **enforced by the server**. Without it they are kept in the browser, for demos.
- Test mode means any signed-in user can “upgrade” with a test card. Connect a real payment processor before charging people.

## Accounts without setup
With no Supabase keys, login and signup still work using **demo accounts saved in the browser** (passwords are hashed with PBKDF2). Each browser has its own accounts, and reset-password emails aren’t available. Add Supabase (below) for real accounts that work on every device.

## Database, accounts & real-time (free, Supabase)
With Supabase connected, Rankora stores **users, 3-day trials, plans, daily usage, invoices and each workspace** (saved keywords, audits, rank tracker, tasks) in Postgres. The API counts usage in the database before running a tool, so limits can't be bypassed from the browser. Every open tab updates live through Supabase Realtime: usage bars, plan changes and workspace data stay in sync across devices.

1. Create a free project at supabase.com (no credit card).
2. **SQL Editor → New query**: paste all of [`supabase/schema.sql`](supabase/schema.sql) and **Run**. It creates the tables, row-level security, the sign-up trigger that starts each trial, the usage counter and the Realtime publication. It's safe to run again, and it also creates profiles for users who already signed up.
3. **Authentication → URL Configuration**: set **Site URL** to your live address (e.g. `https://rankora-weld.vercel.app`) and add `https://rankora-weld.vercel.app/**` and `http://localhost:5173/**` to **Redirect URLs**.
4. **Project Settings → API Keys** (or **API**): copy the **Project URL**, the **publishable / anon** key and the **secret / service_role** key.
5. Vercel → Project → Settings → **Environment Variables**, then **Redeploy**:

   | Name | Value | Notes |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | Project URL | browser, read at build time |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable / anon key | browser; `VITE_SUPABASE_ANON_KEY` also works |
   | `SUPABASE_URL` | Project URL | server |
   | `SUPABASE_SECRET_KEY` | secret / service_role key | **server only — never expose it** (`SUPABASE_SERVICE_ROLE_KEY` also works) |

6. Open `/api/health`: it should show `"db":true`.

This repo already points at Rankora's Supabase project: the Project URL and publishable key (both public by design) are in [`server/supabase-public.ts`](server/supabase-public.ts), so the only variable the live site needs is **`SUPABASE_SECRET_KEY`**. Env vars override the built-in values; `VITE_SUPABASE_URL=off` switches back to browser-only demo accounts.
7. Optional Google button: enable Google under **Authentication → Providers**, then add `VITE_SUPABASE_GOOGLE=1` and redeploy.

See everyone live in **Table Editor**: `profiles` (plan, trial end), `usage` (per user, per day, per tool), `invoices`, `workspaces`. To give someone Pro by hand, edit their `plan` in `profiles`; their open app updates immediately. Usage resets at midnight UTC.

If only the `VITE_` keys are set, accounts work but plans and usage stay in the browser. Supabase's built-in email sender is rate-limited; for many users, connect your own SMTP under Authentication → Emails.

## AI Assistant (free, Google Gemini)
The **AI Assistant** (`/app/ai`) is an SEO strategist that reads the user's latest audit, saved keywords and rankings:
- **Full SEO report**: executive summary, scorecard, prioritized fixes and a 30-day plan, ready to send to a client.
- **Fix my page**: every audit issue explained, with copy-paste fixes. Also opens from **Fix with AI** on Site Audit.
- **Content brief**: titles, outline, questions and word count for a keyword. Also opens from Keyword Research.
- **Titles & meta**: title and meta description options for a draft. Also opens from Content Optimizer.
- **Chat**: ask anything about SEO; answers stream in live. Any answer can be copied, downloaded (.md) or saved to **Reports**.

Setup:
1. Go to **aistudio.google.com** → **Get API key** → **Create API key** (free, no card).
2. In Vercel → Settings → Environment Variables add `GEMINI_API_KEY`, then **Redeploy**.
3. `/api/health` should show `"ai":true`.
4. If your database was set up before AI was added, run [`supabase/updates/2026-12-add-ai.sql`](supabase/updates/2026-12-add-ai.sql) in the Supabase SQL Editor (or re-run `supabase/schema.sql`).

Daily AI requests: Starter 5, Pro 150, Agency 600 (counted in the database). The key stays on the server. On the free Gemini tier Google may use prompts to improve its products and limits requests per minute; when the quota is reached users see "The AI is busy right now". `GEMINI_MODEL` picks another model.

## PageSpeed API key (free)
1. Open Google Cloud Console → create a project → APIs & Services → Library → enable **PageSpeed Insights API**.
2. APIs & Services → Credentials → **Create credentials → API key**.
3. Copy `.env.example` to `.env` and set `PAGESPEED_API_KEY=your-key`, then restart the server.

The key stays on the server and is never sent to the browser. Without a key, Google's shared anonymous quota is usually exhausted, so tests fail with a message saying to add a key.

## Notes
- Keyword metrics are relative estimates, not search-volume data. Plug in a paid data API in `server/keywords.ts` for absolute volumes.
- Auth, billing and team seats shown on the pricing section are UI only.
- Private/local addresses are blocked from auditing; set `ALLOW_PRIVATE_TARGETS=1` for local testing.
