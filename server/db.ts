import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { NextFunction, Request, Response } from 'express'
import { PLANS, effectivePlan, type Billing, type Feature, type PlanId } from './plans.js'
import { SUPABASE_PUBLIC_URL } from './supabase-public.js'

/**
 * Server-side Supabase access (service role). When configured, every metered API call must come from a
 * signed-in user, and usage is counted in the database, so limits can't be bypassed from the browser.
 */
const envUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const url = envUrl === 'off' ? undefined : envUrl || SUPABASE_PUBLIC_URL
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

export const DB_ENABLED = Boolean(url && secret)
export const admin: SupabaseClient | null = DB_ENABLED
  ? createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
  : null

export interface Profile { id: string; email: string | null; full_name: string; plan: PlanId; billing: Billing | null; plan_since: string | null; trial_ends_at: string; created_at: string }

// Short cache so a burst of requests doesn't re-verify the same token every time
const tokenCache = new Map<string, { at: number; userId: string }>()

export async function userFromRequest(req: Request): Promise<string | null> {
  const h = req.headers.authorization || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : ''
  if (!token || !admin) return null
  const hit = tokenCache.get(token)
  if (hit && Date.now() - hit.at < 60_000) return hit.userId
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) return null
  tokenCache.set(token, { at: Date.now(), userId: data.user.id })
  if (tokenCache.size > 5000) tokenCache.clear()
  return data.user.id
}

/** Turns a database error into a message that says how to fix it. */
export function dbProblem(e: { code?: string; message?: string }) {
  const m = e.message || ''
  if (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache/i.test(m)) return 'The database tables are missing: run supabase/schema.sql in the Supabase SQL Editor.'
  if (e.code === '42501' || /permission denied/i.test(m)) return 'The server key can’t read the tables: re-run the latest supabase/schema.sql (it grants access), and check SUPABASE_SECRET_KEY is the secret key.'
  if (/invalid api key|jwt|unauthorized/i.test(m)) return 'SUPABASE_SECRET_KEY is not valid for this project: copy a current secret key from Supabase → Project Settings → API Keys.'
  return `Could not load your account (${e.code || 'error'}: ${m.slice(0, 160)}).`
}

/** Quick check used by /api/health, cached for 30 seconds. */
let dbCheck: { at: number; ok: boolean; problem?: string } | null = null
export async function checkDb() {
  if (!admin) return { ok: false, problem: 'not configured' }
  if (dbCheck && Date.now() - dbCheck.at < 30_000) return dbCheck
  const { error, status } = await admin.from('profiles').select('id').limit(1)
  dbCheck = { at: Date.now(), ok: !error, problem: error ? dbProblem({ ...error, code: error.code || String(status) }) : undefined }
  return dbCheck
}

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await admin!.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw new Error(dbProblem(error))
  if (data) return data as Profile
  // Signed up before the schema existed and the backfill missed them: create the row now.
  const { data: u } = await admin!.auth.admin.getUserById(userId)
  const created = u.user?.created_at ?? new Date().toISOString()
  const row = { id: userId, email: u.user?.email ?? null, full_name: String(u.user?.user_metadata?.full_name ?? ''), trial_ends_at: new Date(new Date(created).getTime() + 3 * 86_400_000).toISOString() }
  const { data: ins, error: e2 } = await admin!.from('profiles').upsert(row).select('*').single()
  if (e2) throw new Error('Could not create your account profile.')
  return ins as Profile
}

declare module 'express-serve-static-core' {
  interface Request { userId?: string; metered?: Feature }
}

/** Requires a signed-in user (only when the database is configured). */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!DB_ENABLED) return next()
  try {
    const id = await userFromRequest(req)
    if (!id) return res.status(401).json({ error: 'Please log in again — your session has expired.', code: 'auth' })
    req.userId = id
    next()
  } catch {
    res.status(503).json({ error: 'The account service is unreachable right now. Try again in a moment.' })
  }
}

/** Counts one unit of `feature` against today's allowance before the work runs. */
export function meter(feature: Feature) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!DB_ENABLED) return next()
    await requireUser(req, res, async () => {
      try {
        const p = await getProfile(req.userId!)
        const plan = effectivePlan(p.plan, p.trial_ends_at)
        const limit = PLANS[plan].limits[feature]
        const { data, error } = await admin!.rpc('consume_usage', { p_user: req.userId, p_feature: feature, p_limit: limit })
        if (error) throw error
        if (data === -1) {
          const msg = limit === 0 ? `This feature isn’t included in the ${PLANS[plan].name} plan.` : `You’ve used all ${limit} for today on ${PLANS[plan].name}.`
          return res.status(402).json({ error: msg, code: 'limit', feature })
        }
        req.metered = feature
        next()
      } catch (e: any) {
        const outdated = e?.code === '23514' || /usage_feature_check/.test(e?.message || '')
        res.status(503).json({ error: outdated ? 'The database needs an update: run the latest supabase/schema.sql in the Supabase SQL Editor.' : e?.message?.includes('schema') ? e.message : 'Couldn’t check your usage right now. Try again in a moment.' })
      }
    })
  }
}

/** Gives the unit back when the work failed. */
export async function refund(req: Request) {
  if (!admin || !req.userId || !req.metered) return
  await admin.rpc('refund_usage', { p_user: req.userId, p_feature: req.metered })
}

export function invoiceId() {
  return `RK-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`
}
