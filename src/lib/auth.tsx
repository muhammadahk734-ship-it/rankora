import type { User as SbUser } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { store } from './storage'
import { AUTH_MODE, authHeaders, channelName, supabase, whenDbKnown } from './supabase'
import type { Billing, PlanId } from '../../server/plans'
import { addInvoice, type Invoice } from './invoices'

export { AUTH_MODE, supabase }
export type { Billing, PlanId }
/**
 * AUTH_MODE 'supabase': real accounts (email confirmation, reset emails, every device).
 * AUTH_MODE 'local': demo accounts saved in this browser, used when no Supabase keys are set.
 */
export const GOOGLE_ENABLED = AUTH_MODE === 'supabase' && import.meta.env.VITE_SUPABASE_GOOGLE === '1'
const TRIAL_MS = 3 * 86_400_000

export interface AppUser {
  id: string
  email: string
  name: string
  createdAt: string
  /** End of the free Pro trial (3 days after signup) */
  trialEndsAt: string
  plan: PlanId
  billing?: Billing
  planSince?: string
}

interface AuthState {
  ready: boolean
  user: AppUser | null
  /** True while the user arrived from a password-reset email link */
  recovering: boolean
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<{ needsConfirmation: boolean }>
  signInWithGoogle(next?: string): Promise<void>
  sendReset(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  /** Test-mode upgrade: activates the plan and records a receipt. */
  upgrade(o: { plan: Exclude<PlanId, 'free'>; billing: Billing; amount: number; brand: string; last4: string }): Promise<Invoice>
  setPlan(plan: PlanId, billing?: Billing): Promise<void>
  signOut(): Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

function friendly(e: any): Error {
  const m: string = e?.message || String(e)
  if (/invalid login credentials/i.test(m)) return new Error('That email and password don’t match an account.')
  if (/email not confirmed/i.test(m)) return new Error('Please confirm your email first — check your inbox for the link.')
  if (/already registered|already exists/i.test(m)) return new Error('An account with this email already exists. Try logging in.')
  if (/rate limit|too many/i.test(m)) return new Error('Too many attempts. Please wait a minute and try again.')
  if (/password should be|weak password/i.test(m)) return new Error('Choose a stronger password (at least 8 characters, with letters and numbers).')
  if (/failed to fetch|network/i.test(m)) return new Error('Can’t reach the sign-in service. Check your connection and try again.')
  if (/session missing|session_not_found|expired/i.test(m)) return new Error('This link has expired. Request a new password reset email.')
  if (/provider is not enabled/i.test(m)) return new Error('Google sign-in isn’t enabled for this site yet.')
  return new Error(m)
}

/** Account from the auth session; plan fields come from user_metadata until the profiles row loads. */
function fromSupabase(u: SbUser): AppUser {
  const md = u.user_metadata || {}
  return {
    id: u.id,
    email: u.email || '',
    name: (md.full_name || md.name || '') as string,
    createdAt: u.created_at,
    trialEndsAt: new Date(new Date(u.created_at).getTime() + TRIAL_MS).toISOString(),
    plan: (['pro', 'agency'].includes(md.plan) ? md.plan : 'free') as PlanId,
    billing: md.billing,
    planSince: md.planSince,
  }
}

interface ProfileRow { full_name: string; plan: PlanId; billing: Billing | null; plan_since: string | null; trial_ends_at: string }
const withProfile = (u: AppUser, p: ProfileRow): AppUser => ({
  ...u, name: p.full_name || u.name, plan: p.plan, billing: p.billing ?? undefined, planSince: p.plan_since ?? undefined, trialEndsAt: p.trial_ends_at,
})

async function postJSON<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(body) })
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`)
  return data as T
}

/* ---------------- Local (browser) accounts ---------------- */

interface LocalAccount extends AppUser { salt: string; hash: string }
const ACC_KEY = 'rankora:accounts'
const SES_KEY = 'rankora:session'

const readAccounts = (): LocalAccount[] => { try { return JSON.parse(localStorage.getItem(ACC_KEY) || '[]') } catch { return [] } }
const writeAccounts = (a: LocalAccount[]) => localStorage.setItem(ACC_KEY, JSON.stringify(a))
const toUser = ({ salt: _s, hash: _h, ...u }: LocalAccount): AppUser => ({ ...u, trialEndsAt: u.trialEndsAt || new Date(new Date(u.createdAt).getTime() + TRIAL_MS).toISOString() })
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

async function hashPassword(password: string, salt: string) {
  const subtle = globalThis.crypto?.subtle
  if (subtle) {
    const base = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
    const bits = await subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120_000, hash: 'SHA-256' }, base, 256)
    return hex(bits)
  }
  // Very old browsers without WebCrypto: weak fallback (demo accounts only)
  let h = 2166136261
  for (const c of salt + password) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0).toString(16)
}

function localSessionUser(): AppUser | null {
  if (AUTH_MODE !== 'local') return null
  try {
    const id = localStorage.getItem(SES_KEY)
    const acc = id ? readAccounts().find((a) => a.id === id) : undefined
    return acc ? toUser(acc) : null
  } catch { return null }
}

/* ---------------- Provider ---------------- */

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AppUser | null>(() => {
    const u = localSessionUser()
    store.setUser(u?.id ?? null)
    return u
  })
  const [ready, setReady] = useState(AUTH_MODE === 'local')
  const [recovering, setRecovering] = useState(false)

  const [db, setDb] = useState(false)
  const setUser = (u: AppUser | null) => { store.setUser(u?.id ?? null); setUserState(u) }
  const uid = user?.id

  useEffect(() => {
    if (!supabase) return
    whenDbKnown().then(setDb)
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session ? fromSupabase(data.session.user) : null)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Keep plan fields already loaded from the profiles table when the token refreshes
      setUserState((prev) => {
        const next = s ? fromSupabase(s.user) : null
        store.setUser(next?.id ?? null)
        return next && prev?.id === next.id ? { ...next, plan: prev.plan, billing: prev.billing, planSince: prev.planSince, trialEndsAt: prev.trialEndsAt, name: prev.name || next.name } : next
      })
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Database mode: load the profile row (plan, trial) and follow live changes, e.g. an upgrade on another device.
  useEffect(() => {
    if (!supabase || !db || !uid) return
    let live = true
    const load = async () => {
      const { data } = await supabase!.from('profiles').select('full_name, plan, billing, plan_since, trial_ends_at').eq('id', uid).maybeSingle()
      if (live && data) setUserState((u) => (u && u.id === uid ? withProfile(u, data as ProfileRow) : u))
    }
    load()
    const ch = supabase.channel(channelName(`profile:${uid}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` }, (p) => {
        if (p.new && 'plan' in p.new) setUserState((u) => (u && u.id === uid ? withProfile(u, p.new as ProfileRow) : u))
      })
      .subscribe()
    return () => { live = false; supabase!.removeChannel(ch) }
  }, [db, uid])

  const value = useMemo<AuthState>(() => {
  const setPlan = async (plan: PlanId, billing?: Billing) => {
    if (!user) throw new Error('Log in first.')
    const patch = { plan, billing: plan === 'free' ? undefined : billing, planSince: plan === 'free' ? undefined : new Date().toISOString() }
    if (supabase && db) {
      if (plan !== 'free') throw new Error('Use checkout to upgrade.')
      await postJSON('/api/billing/cancel', {})
      setUserState((u) => (u ? { ...u, plan: 'free', billing: undefined, planSince: undefined } : u))
      return
    }
    if (supabase) {
      const { data, error } = await supabase.auth.updateUser({ data: patch })
      if (error) throw friendly(error)
      if (data.user) setUser(fromSupabase(data.user))
      return
    }
    writeAccounts(readAccounts().map((a) => (a.id === user.id ? { ...a, ...patch } : a)))
    setUser({ ...user, ...patch })
  }
  return {
    ready, user, recovering,
    async signIn(email, password) {
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw friendly(error)
        return
      }
      const acc = readAccounts().find((a) => a.email === email.trim().toLowerCase())
      if (!acc || (await hashPassword(password, acc.salt)) !== acc.hash) throw new Error('That email and password don’t match an account.')
      localStorage.setItem(SES_KEY, acc.id)
      setUser(toUser(acc))
    },
    async signUp(name, email, password) {
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: name.trim(), plan: 'free' }, emailRedirectTo: `${location.origin}/app` },
        })
        if (error) throw friendly(error)
        // Supabase returns a user with no identities when the email is already registered (and confirmation is on)
        if (data.user && data.user.identities?.length === 0) throw new Error('An account with this email already exists. Try logging in.')
        return { needsConfirmation: !data.session }
      }
      const accounts = readAccounts()
      const mail = email.trim().toLowerCase()
      if (accounts.some((a) => a.email === mail)) throw new Error('An account with this email already exists. Try logging in.')
      const salt = crypto.randomUUID()
      const now = new Date()
      const acc: LocalAccount = { id: crypto.randomUUID(), email: mail, name: name.trim(), createdAt: now.toISOString(), trialEndsAt: new Date(now.getTime() + TRIAL_MS).toISOString(), plan: 'free', salt, hash: await hashPassword(password, salt) }
      writeAccounts([...accounts, acc])
      localStorage.setItem(SES_KEY, acc.id)
      setUser(toUser(acc))
      return { needsConfirmation: false }
    },
    async signInWithGoogle(next = '/app') {
      if (!supabase) throw new Error('Google sign-in isn’t enabled for this site yet.')
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${next}` } })
      if (error) throw friendly(error)
    },
    async sendReset(email) {
      if (!supabase) throw new Error('Reset emails need the sign-in service, which isn’t connected on this site yet. Demo accounts live in this browser — create a new account if you’ve forgotten your password.')
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset-password` })
      if (error) throw friendly(error)
    },
    async updatePassword(password) {
      if (supabase) {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw friendly(error)
      } else {
        if (!user) throw new Error('Log in first to change your password.')
        const salt = crypto.randomUUID()
        const hash = await hashPassword(password, salt)
        writeAccounts(readAccounts().map((a) => (a.id === user.id ? { ...a, salt, hash } : a)))
      }
      setRecovering(false)
    },
    async upgrade({ plan, billing, amount, brand, last4 }) {
      if (!user) throw new Error('Log in first.')
      if (supabase && db) {
        const { invoice } = await postJSON<{ invoice: any }>('/api/billing/checkout', { plan, billing, brand, last4 })
        setUserState((u) => (u ? { ...u, plan, billing, planSince: new Date().toISOString() } : u))
        return { id: invoice.id, plan: invoice.plan, billing: invoice.billing, amount: Number(invoice.amount), brand: invoice.brand, last4: invoice.last4, at: invoice.created_at }
      }
      await setPlan(plan, billing)
      return addInvoice(user.id, { plan, billing, amount, brand, last4 })
    },
    setPlan,
    async signOut() {
      if (supabase) await supabase.auth.signOut()
      else { localStorage.removeItem(SES_KEY); setUser(null) }
    },
  }
  }, [ready, user, recovering, db])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}

export function displayName(u: AppUser | null) {
  return u?.name?.trim() || u?.email?.split('@')[0] || 'there'
}
