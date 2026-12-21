import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAuth, type PlanId } from './auth'
import { channelName, dbMode, supabase, useDbMode } from './supabase'
import { PLANS, TRIAL_DAYS, usageDay, type Feature } from '../../server/plans'
export { PLANS, FEATURES, TRIAL_DAYS, priceFor, chargeFor, effectivePlan, usageDay, type Feature } from '../../server/plans'
const DAY = 86_400_000

/* ---------------- Daily usage ----------------
 * Database mode: counters live in the `usage` table. The server counts each call; the app reads the rows and
 * follows live changes, so every tab and device shows the same numbers.
 * Otherwise: counted in this browser.
 * Either way the day resets at midnight UTC. */

type Usage = { day: string } & Record<Feature, number>
const blank = (): Usage => ({ day: usageDay(), audits: 0, keywords: 0, pagespeed: 0, ranks: 0, ai: 0 })
const subs = new Set<() => void>()
const cache = new Map<string, Usage>()
const emit = () => subs.forEach((s) => s())

function readUsage(uid: string): Usage {
  const c = cache.get(uid)
  if (c && c.day === usageDay()) return c
  let u = blank()
  if (!dbMode()) {
    try {
      const raw = JSON.parse(localStorage.getItem(`rankora:usage:${uid}`) || 'null')
      if (raw?.day === usageDay()) u = { ...blank(), ...raw }
    } catch { /* ignore */ }
  }
  cache.set(uid, u)
  return u
}

async function fetchRemote(uid: string) {
  if (!supabase) return
  const { data } = await supabase.from('usage').select('feature, count').eq('user_id', uid).eq('day', usageDay())
  const u = blank()
  for (const r of data ?? []) if (r.feature in u) (u as any)[r.feature] = r.count
  cache.set(uid, u)
  emit()
}

function bump(uid: string, f: Feature) {
  if (dbMode()) {
    // The server already counted it; show it straight away, then confirm from the database.
    const u = readUsage(uid)
    cache.set(uid, { ...u, [f]: u[f] + 1 })
    emit()
    setTimeout(() => fetchRemote(uid), 400)
    return
  }
  const u = { ...readUsage(uid), [f]: readUsage(uid)[f] + 1 }
  cache.set(uid, u)
  try { localStorage.setItem(`rankora:usage:${uid}`, JSON.stringify(u)) } catch { /* ignore */ }
  emit()
}

/** Database mode: load today's counters and follow live changes for this user. */
function useRemoteUsage(uid: string | undefined) {
  const db = useDbMode()
  useEffect(() => {
    if (!db || !uid || !supabase) return
    cache.delete(uid)
    fetchRemote(uid)
    const ch = supabase.channel(channelName(`usage:${uid}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'usage', filter: `user_id=eq.${uid}` }, () => { fetchRemote(uid) })
      .subscribe()
    return () => { supabase!.removeChannel(ch) }
  }, [db, uid])
}

export { listInvoices, addInvoice, useInvoices, type Invoice } from './invoices'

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
  useRemoteUsage(user?.id)
  const usage = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => readUsage(uid))

  const trialEndsAt = user ? new Date(user.trialEndsAt).getTime() : now
  const created = trialEndsAt - TRIAL_DAYS * DAY
  const paid = user?.plan && user.plan !== 'free' ? user.plan : null
  const inTrial = !paid && now < trialEndsAt
  const effective: PlanId = paid ?? (inTrial ? 'pro' : 'free')
  const limits = PLANS[effective].limits
  const midnight = new Date(); midnight.setUTCHours(24, 0, 0, 0)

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
