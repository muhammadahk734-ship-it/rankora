import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { SUPABASE_PUBLIC_URL, SUPABASE_PUBLISHABLE_KEY } from '../../server/supabase-public'

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const url = envUrl === 'off' ? undefined : envUrl || SUPABASE_PUBLIC_URL
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || SUPABASE_PUBLISHABLE_KEY) as string | undefined
const STATIC = import.meta.env.VITE_STATIC === '1'

/** Real accounts when Supabase keys are set at build time (not in the static preview). */
export const AUTH_MODE: 'supabase' | 'local' = url && key && !STATIC ? 'supabase' : 'local'

export const supabase: SupabaseClient | null = AUTH_MODE === 'supabase'
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

/** Bearer header for our own API, so the server can tell who is calling. */
export async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {}
  const { data } = await supabase.auth.getSession()
  return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}
}

/**
 * "Database mode": Supabase accounts AND the server has its secret key, so plans, trials and usage live in
 * the database (enforced by the server). Otherwise they're kept in the browser.
 */
let db: boolean | null = AUTH_MODE === 'supabase' ? null : false
const subs = new Set<() => void>()
if (db === null) {
  fetch('/api/health').then((r) => r.json()).then((h) => { db = Boolean(h?.db) }).catch(() => { db = false }).finally(() => subs.forEach((f) => f()))
}
export const dbMode = () => db === true
export function useDbMode(): boolean | null {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => db)
}
export function whenDbKnown(): Promise<boolean> {
  if (db !== null) return Promise.resolve(db)
  return new Promise((res) => { const f = () => { if (db !== null) { subs.delete(f); res(db) } }; subs.add(f) })
}

/** Realtime channel names must be unique per subscription: supabase.channel() returns an
 *  already-subscribed channel for a repeated name, and adding listeners to it throws. */
let seq = 0
export const channelName = (base: string) => `${base}:${Date.now().toString(36)}${(seq++).toString(36)}`
