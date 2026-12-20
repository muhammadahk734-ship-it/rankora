import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAuth, type Billing, type PlanId } from './auth'

export type Feature = 'audits' | 'keywords' | 'pagespeed' | 'ranks'

export const TRIAL_DAYS = 3
const DAY = 86_400_000

export const PLANS: Record<PlanId, { name: string; price: number; tagline: string; limits: Record<Feature, number>; ideas: number; features: string[] }> = {
  free: {
    name: 'Starter', price: 0, tagline: 'For trying Rankora on your own site.',
    limits: { audits: 3, keywords: 5, pagespeed: 0, ranks: 10 }, ideas: 50,
    features: ['3 site audits / day', '5 keyword searches / day', '10 rank checks / day', '50 keyword ideas / search', 'Content optimizer & SERP preview'],
  },
  pro: {
    name: 'Pro', price: 29, tagline: 'For marketers and growing businesses.',
    limits: { audits: 100, keywords: 200, pagespeed: 50, ranks: 300 }, ideas: 250,
    features: ['100 site audits / day', '200 keyword searches / day', '300 rank checks / day', '250 keyword ideas / search', 'Google PageSpeed & Core Web Vitals', 'Exports & audit history', 'Priority support'],
  },
  agency: {
    name: 'Agency', price: 89, tagline: 'For teams managing many clients.',
    limits: { audits: 500, keywords: 1000, pagespeed: 200, ranks: 1500 }, ideas: 250,
    features: ['Everything in Pro', '500 site audits / day', '1,000 keyword searches / day', '200 PageSpeed tests / day', 'Client workspaces', 'White-label reports'],
  },
}

export const FEATURES: Record<Feature, { label: string; unit: string }> = {
  audits: { label: 'Site audits', unit: 'audits' },
  keywords: { label: 'Keyword searches', unit: 'searches' },
  pagespeed: { label: 'PageSpeed tests', unit: 'tests' },
  ranks: { label: 'Rank checks', unit: 'rank checks' },
}

export const priceFor = (plan: PlanId, billing: Billing) => (billing === 'yearly' ? Math.round(PLANS[plan].price * 0.8) : PLANS[plan].price)
/** Amount charged today: one month, or twelve discounted months up front. */
export const chargeFor = (plan: PlanId, billing: Billing) => (billing === 'yearly' ? priceFor(plan, 'yearly') * 12 : PLANS[plan].price)

/* ---------------- Daily usage (per account, per browser) ---------------- */

type Usage = { day: string } & Record<Feature, number>
const today = () => new Date().toLocaleDateString('en-CA')
const blank = (): Usage => ({ day: today(), audits: 0, keywords: 0, pagespeed: 0, ranks: 0 })
const subs = new Set<() => void>()
const cache = new Map<string, Usage>()

function readUsage(uid: string): Usage {
  const c = cache.get(uid)
  if (c && c.day === today()) return c
  let u = blank()
  try {
    const raw = JSON.parse(localStorage.getItem(`rankora:usage:${uid}`) || 'null')
    if (raw?.day === today()) u = { ...blank(), ...raw }
  } catch { /* ignore */ }
  cache.set(uid, u)
  return u
}
function bump(uid: string, f: Feature) {
  const u = { ...readUsage(uid), [f]: readUsage(uid)[f] + 1 }
  cache.set(uid, u)
  try { localStorage.setItem(`rankora:usage:${uid}`, JSON.stringify(u)) } catch { /* ignore */ }
  subs.forEach((s) => s())
}

/* ---------------- Invoices (test-mode receipts) ---------------- */

export interface Invoice { id: string; plan: PlanId; billing: Billing; amount: number; brand: string; last4: string; at: string }
const invKey = (uid: string) => `rankora:invoices:${uid}`
export function listInvoices(uid: string): Invoice[] {
  try { return JSON.parse(localStorage.getItem(invKey(uid)) || '[]') } catch { return [] }
}
export function addInvoice(uid: string, inv: Omit<Invoice, 'id' | 'at'>): Invoice {
  const full: Invoice = { ...inv, id: `RK-${Date.now().toString(36).toUpperCase()}`, at: new Date().toISOString() }
  try { localStorage.setItem(invKey(uid), JSON.stringify([full, ...listInvoices(uid)].slice(0, 50))) } catch { /* ignore */ }
  return full
}

/* ---------------- Hook ---------------- */

export function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), every); return () => clearInterval(t) }, [every])
  return now
}

export function formatLeft(ms: number) {
  if (ms <= 0) return '0m'
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000)
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`
}

export function usePlan() {
  const { user } = useAuth()
  const now = useNow()
  const uid = user?.id ?? 'anon'
  const usage = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => readUsage(uid))

  const created = user ? new Date(user.createdAt).getTime() : now
  const trialEndsAt = created + TRIAL_DAYS * DAY
  const paid = user?.plan && user.plan !== 'free' ? user.plan : null
  const inTrial = !paid && now < trialEndsAt
  const effective: PlanId = paid ?? (inTrial ? 'pro' : 'free')
  const limits = PLANS[effective].limits
  const midnight = new Date(); midnight.setHours(24, 0, 0, 0)

  return {
    paid,
    inTrial,
    trialEnded: !paid && !inTrial,
    trialEndsAt,
    trialLeftMs: Math.max(0, trialEndsAt - now),
    trialProgress: Math.min(1, Math.max(0, (now - created) / (TRIAL_DAYS * DAY))),
    effective,
    label: paid ? PLANS[paid].name : inTrial ? 'Pro trial' : 'Starter',
    ideas: PLANS[effective].ideas,
    usage,
    limits,
    resetsInMs: midnight.getTime() - now,
    left: (f: Feature) => Math.max(0, limits[f] - usage[f]),
    canUse: (f: Feature) => usage[f] < limits[f],
    consume: (f: Feature) => bump(uid, f),
  }
}
