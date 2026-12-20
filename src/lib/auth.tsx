import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { STATIC } from './api'
import { store } from './storage'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

/** Accounts are on when Supabase keys are set at build time (and not in the static preview). */
export const AUTH_ENABLED = Boolean(url && key) && !STATIC
export const GOOGLE_ENABLED = AUTH_ENABLED && import.meta.env.VITE_SUPABASE_GOOGLE === '1'

export const supabase: SupabaseClient | null = AUTH_ENABLED ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null

interface AuthState {
  ready: boolean
  session: Session | null
  user: User | null
  /** True while the user arrived from a password-reset email link */
  recovering: boolean
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<{ needsConfirmation: boolean }>
  signInWithGoogle(next?: string): Promise<void>
  sendReset(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      store.setUser(data.session?.user.id ?? null)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      store.setUser(s?.user.id ?? null)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthState>(() => ({
    ready, session, user: session?.user ?? null, recovering,
    async signIn(email, password) {
      const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw friendly(error)
    },
    async signUp(name, email, password) {
      const { data, error } = await supabase!.auth.signUp({
        email: email.trim(), password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: `${location.origin}/app` },
      })
      if (error) throw friendly(error)
      // Supabase returns a user with no identities when the email is already registered (and confirmation is on)
      if (data.user && data.user.identities?.length === 0) throw new Error('An account with this email already exists. Try logging in.')
      return { needsConfirmation: !data.session }
    },
    async signInWithGoogle(next = '/app') {
      const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${next}` } })
      if (error) throw friendly(error)
    },
    async sendReset(email) {
      const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset-password` })
      if (error) throw friendly(error)
    },
    async updatePassword(password) {
      const { error } = await supabase!.auth.updateUser({ password })
      if (error) throw friendly(error)
      setRecovering(false)
    },
    async signOut() {
      await supabase?.auth.signOut()
    },
  }), [ready, session, recovering])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}

export function displayName(u: User | null) {
  const n = (u?.user_metadata?.full_name || u?.user_metadata?.name || '') as string
  return n.trim() || u?.email?.split('@')[0] || 'Guest'
}
