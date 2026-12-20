import express from 'express'
import { auditUrl } from './audit.js'
import { researchKeywords } from './keywords.js'
import { runPageSpeed } from './pagespeed.js'
import { checkRank } from './rank.js'

// Load .env (PAGESPEED_API_KEY, PORT…) when present — Node 21.7+
try { process.loadEnvFile() } catch { /* no .env file */ }

/** The Express app: API routes only. Used by the Node server (index.ts) and the Vercel function (api/index.ts). */
const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1) // behind Render/Vercel/HF proxies: rate-limit by the real client IP
app.use(express.json({ limit: '1mb' }))

// Tiny in-memory rate limiter: 30 requests / minute / IP on API routes
const hits = new Map<string, { n: number; t: number }>()
app.use('/api', (req, res, next) => {
  const ip = req.ip || 'anon'
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || now - h.t > 60_000) hits.set(ip, { n: 1, t: now })
  else if (++h.n > 30) return res.status(429).json({ error: 'Too many requests — try again in a minute.' })
  next()
})

app.get('/api/health', (_req, res) => res.json({ ok: true, version: '1.2.0', pagespeedKey: Boolean(process.env.PAGESPEED_API_KEY), rankSource: process.env.SERPER_API_KEY ? 'google' : 'duckduckgo' }))

app.post('/api/audit', async (req, res) => {
  const url = String(req.body?.url || '')
  if (!url) return res.status(400).json({ error: 'Enter a URL to audit' })
  try {
    res.json(await auditUrl(url))
  } catch (e: any) {
    const msg = e?.name === 'AbortError' ? 'The site took too long to respond (15s timeout).' : e?.message || 'Could not fetch that URL'
    res.status(422).json({ error: msg })
  }
})

app.get('/api/keywords', async (req, res) => {
  try {
    res.json(await researchKeywords(String(req.query.q || ''), String(req.query.hl || 'en'), String(req.query.gl || 'us')))
  } catch (e: any) {
    res.status(422).json({ error: e?.message || 'Keyword research failed' })
  }
})

app.get('/api/pagespeed', async (req, res) => {
  const url = String(req.query.url || '')
  const strategy = req.query.strategy === 'desktop' ? 'desktop' : 'mobile'
  if (!url) return res.status(400).json({ error: 'Enter a URL to test' })
  try {
    res.json(await runPageSpeed(url, strategy))
  } catch (e: any) {
    res.status(422).json({ error: e?.message || 'PageSpeed test failed' })
  }
})

app.get('/api/rank', async (req, res) => {
  try {
    res.json(await checkRank(String(req.query.q || ''), String(req.query.domain || ''), String(req.query.gl || 'us'), String(req.query.hl || 'en')))
  } catch (e: any) {
    const msg = e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'The search source took too long to answer. Try again.' : e?.message || 'Rank check failed'
    res.status(422).json({ error: msg })
  }
})

export default app
