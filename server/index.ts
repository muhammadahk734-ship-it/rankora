import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { auditUrl } from './audit.ts'
import { researchKeywords } from './keywords.ts'
import { runPageSpeed } from './pagespeed.ts'

// Load .env (PAGESPEED_API_KEY, PORT…) when present — Node 21.7+
try { process.loadEnvFile() } catch { /* no .env file */ }

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1) // behind Render/Railway proxies: rate-limit by the real client IP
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

app.get('/api/health', (_req, res) => res.json({ ok: true, version: '1.1.0', pagespeedKey: Boolean(process.env.PAGESPEED_API_KEY) }))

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

if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
  app.use(express.static(dist, { maxAge: '7d', index: false }))
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

const port = Number(process.env.PORT || 8787)
app.listen(port, () => console.log(`Rankora API listening on http://localhost:${port}`))
