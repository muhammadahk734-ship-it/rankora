import express from 'express'
import { auditUrl } from './audit.js'
import { researchKeywords } from './keywords.js'
import { runPageSpeed } from './pagespeed.js'
import { checkRank } from './rank.js'
import { AI_ENABLED, AiError, streamAi, validate } from './ai.js'
import { DB_ENABLED, admin, checkDb, getProfile, invoiceId, meter, refund, requireUser } from './db.js'
import { chargeFor, type Billing, type PlanId } from './plans.js'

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

app.get('/api/health', async (_req, res) => {
  const check = DB_ENABLED ? await checkDb().catch((e) => ({ ok: false, problem: String(e?.message || e) })) : null
  res.json({ ok: true, version: '1.3.2', pagespeedKey: Boolean(process.env.PAGESPEED_API_KEY), rankSource: process.env.SERPER_API_KEY ? 'google' : 'duckduckgo', db: DB_ENABLED, dbReady: check ? check.ok : false, ...(check && !check.ok ? { dbProblem: check.problem } : {}), ai: AI_ENABLED() })
})

app.post('/api/audit', (req, res, next) => (String(req.body?.url || '') ? next() : res.status(400).json({ error: 'Enter a URL to audit' })), meter('audits'), async (req, res) => {
  const url = String(req.body?.url || '')
  try {
    res.json(await auditUrl(url))
  } catch (e: any) {
    await refund(req)
    const msg = e?.name === 'AbortError' ? 'The site took too long to respond (15s timeout).' : e?.message || 'Could not fetch that URL'
    res.status(422).json({ error: msg })
  }
})

app.get('/api/keywords', (req, res, next) => (String(req.query.q || '').trim() ? next() : res.status(400).json({ error: 'Enter a seed keyword' })), meter('keywords'), async (req, res) => {
  try {
    res.json(await researchKeywords(String(req.query.q || ''), String(req.query.hl || 'en'), String(req.query.gl || 'us')))
  } catch (e: any) {
    await refund(req)
    res.status(422).json({ error: e?.message || 'Keyword research failed' })
  }
})

app.get('/api/pagespeed', (req, res, next) => (String(req.query.url || '') ? next() : res.status(400).json({ error: 'Enter a URL to test' })), meter('pagespeed'), async (req, res) => {
  const url = String(req.query.url || '')
  const strategy = req.query.strategy === 'desktop' ? 'desktop' : 'mobile'
  try {
    res.json(await runPageSpeed(url, strategy))
  } catch (e: any) {
    await refund(req)
    res.status(422).json({ error: e?.message || 'PageSpeed test failed' })
  }
})

app.get('/api/rank', (req, res, next) => (String(req.query.q || '').trim() && String(req.query.domain || '').trim() ? next() : res.status(400).json({ error: 'Enter a keyword and your domain' })), meter('ranks'), async (req, res) => {
  try {
    res.json(await checkRank(String(req.query.q || ''), String(req.query.domain || ''), String(req.query.gl || 'us'), String(req.query.hl || 'en')))
  } catch (e: any) {
    await refund(req)
    const msg = e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'The search source took too long to answer. Try again.' : e?.message || 'Rank check failed'
    res.status(422).json({ error: msg })
  }
})

/* ---------- AI (Google Gemini). Streams plain text; a mid-stream failure ends with "\n\n[[error]]message". ---------- */

app.post('/api/ai', (req, res, next) => {
  if (!AI_ENABLED()) return res.status(503).json({ error: 'AI isn’t set up yet. Add a free GEMINI_API_KEY in the server settings.', code: 'ai_off' })
  const v = validate(req.body)
  if (typeof v === 'string') return res.status(400).json({ error: v })
  req.body = v
  next()
}, meter('ai'), async (req, res) => {
  const ctrl = new AbortController()
  res.on('close', () => { if (!res.writableEnded) ctrl.abort() })
  let started = false
  try {
    for await (const chunk of streamAi(req.body, ctrl.signal)) {
      if (!started) {
        started = true
        res.status(200).set({ 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' })
        res.flushHeaders()
      }
      res.write(chunk)
    }
    res.end()
  } catch (e: any) {
    if (ctrl.signal.aborted) return
    const msg = e instanceof AiError ? e.message : 'The AI request failed. Try again.'
    if (started) { res.end(`\n\n[[error]]${msg}`); return }
    await refund(req)
    res.status(e instanceof AiError ? e.status : 502).json({ error: msg, code: 'ai' })
  }
})

/* ---------- Billing (TEST MODE: no payment processor; the browser only accepts public test cards) ---------- */

app.post('/api/billing/checkout', requireUser, async (req, res) => {
  if (!DB_ENABLED) return res.status(501).json({ error: 'The database isn’t connected on this server.' })
  const plan = req.body?.plan as PlanId
  const billing = req.body?.billing as Billing
  if (!['pro', 'agency'].includes(plan) || !['monthly', 'yearly'].includes(billing)) return res.status(400).json({ error: 'Choose a plan and billing period.' })
  const brand = String(req.body?.brand || 'Card').slice(0, 20)
  const last4 = String(req.body?.last4 || '').replace(/\D/g, '').slice(-4)
  try {
    await getProfile(req.userId!)
    const now = new Date().toISOString()
    const { error } = await admin!.from('profiles').update({ plan, billing, plan_since: now }).eq('id', req.userId!)
    if (error) throw error
    const invoice = { id: invoiceId(), user_id: req.userId!, plan, billing, amount: chargeFor(plan, billing), brand, last4, test_mode: true }
    const { data, error: e2 } = await admin!.from('invoices').insert(invoice).select('*').single()
    if (e2) throw e2
    res.json({ invoice: data })
  } catch {
    res.status(503).json({ error: 'Couldn’t activate your plan right now. Nothing was charged — try again.' })
  }
})

app.post('/api/billing/cancel', requireUser, async (req, res) => {
  if (!DB_ENABLED) return res.status(501).json({ error: 'The database isn’t connected on this server.' })
  const { error } = await admin!.from('profiles').update({ plan: 'free', billing: null, plan_since: null }).eq('id', req.userId!)
  if (error) return res.status(503).json({ error: 'Couldn’t change your plan right now.' })
  res.json({ ok: true })
})

export default app
