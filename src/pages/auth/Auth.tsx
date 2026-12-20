import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Lock, Mail, MailCheck, Sparkles, User as UserIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo } from '../../components/Logo'
import { ScoreRing } from '../../components/ui'
import { AUTH_ENABLED, GOOGLE_ENABLED, useAuth } from '../../lib/auth'

const AuthScene = lazy(() => import('../../components/AuthScene'))

type Mode = 'login' | 'signup' | 'forgot' | 'reset'

const copy: Record<Mode, { title: string; sub: string }> = {
  login: { title: 'Welcome back', sub: 'Log in to see your audits, saved keywords and drafts.' },
  signup: { title: 'Create your account', sub: 'Free forever on Starter. No credit card needed.' },
  forgot: { title: 'Reset your password', sub: 'Enter your email and we’ll send you a reset link.' },
  reset: { title: 'Choose a new password', sub: 'Pick something you haven’t used before.' },
}

function strength(p: string) {
  let s = 0
  if (p.length >= 8) s++
  if (p.length >= 12) s++
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p)) s++
  return Math.min(4, s)
}
const sLabel = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong']
const sColor = ['#d1435b', '#d1435b', '#c98a0b', '#7d43ff', '#1f9d6b']

function Field({ id, label, icon, children, hint }: { id: string; label: string; icon: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between"><label htmlFor={id} className="text-sm font-medium text-plum">{label}</label>{hint}</div>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ash">{icon}</span>
        {children}
      </div>
    </div>
  )
}

const inputCls = 'w-full rounded-card border border-mist bg-white py-3 pl-11 pr-11 text-[15px] text-iris outline-none transition placeholder:text-ash focus:border-amethyst focus:ring-4 focus:ring-amethyst/10'

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function SidePanel() {
  return (
    <div className="relative hidden overflow-hidden bg-iris lg:block">
      <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: 'radial-gradient(60% 50% at 30% 20%, #5b2bb5 0%, transparent 70%), radial-gradient(50% 40% at 80% 90%, #7a2f8f 0%, transparent 70%)' }} />
      <div className="grid-dots pointer-events-none absolute inset-0 opacity-25 [filter:invert(1)]" />
      <div className="absolute inset-x-0 top-0 h-[70%]">
        <Suspense fallback={null}><AuthScene /></Suspense>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-iris via-iris/95 to-transparent" />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
        className="absolute left-10 top-[16%] flex items-center gap-3 rounded-card bg-white/90 p-3 pr-4 shadow-xl backdrop-blur" style={{ animation: 'floaty 7s ease-in-out infinite' }}>
        <ScoreRing score={92} size={54} stroke={6} label="" />
        <div><div className="text-[11px] text-ash">Site health</div><div className="text-sm font-bold text-iris">Excellent</div></div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
        className="absolute bottom-[40%] right-10 rounded-card bg-white/90 px-4 py-3 shadow-xl backdrop-blur" style={{ animation: 'floaty 8s ease-in-out infinite 1s' }}>
        <div className="text-[11px] text-ash">Keywords saved</div>
        <div className="font-display text-2xl text-iris">128</div>
      </motion.div>
      <div className="absolute inset-x-10 bottom-10 z-10">
        <h2 className="text-[34px] !text-white">Your whole SEO workflow, in one calm place.</h2>
        <ul className="mt-5 space-y-2.5">
          {['Audit any page in seconds', 'Find keywords worth winning', 'Write content that’s built to rank'].map((t) => (
            <li key={t} className="flex items-center gap-2.5 text-sm text-white/80"><span className="grid size-5 place-items-center rounded-full bg-white/15"><Check size={12} strokeWidth={3} /></span>{t}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default function AuthPage({ mode }: { mode: Mode }) {
  const auth = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/app'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<'' | 'confirm' | 'reset' | 'updated'>('')

  useEffect(() => { setError(''); setSent('') }, [mode])

  if (AUTH_ENABLED && auth.ready && auth.user && (mode === 'login' || mode === 'signup')) return <Navigate to={next} replace />

  const s = strength(password)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (mode !== 'reset' && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.')
    if ((mode === 'signup' || mode === 'reset') && (password.length < 8 || s < 2)) return setError('Use at least 8 characters, mixing letters and numbers.')
    if (mode === 'signup' && !name.trim()) return setError('Enter your name.')
    if (mode === 'signup' && !agree) return setError('Please accept the terms to continue.')
    if (mode === 'login' && !password) return setError('Enter your password.')
    setBusy(true)
    try {
      if (mode === 'login') { await auth.signIn(email, password); nav(next, { replace: true }) }
      else if (mode === 'signup') { const r = await auth.signUp(name, email, password); if (r.needsConfirmation) setSent('confirm'); else nav(next, { replace: true }) }
      else if (mode === 'forgot') { await auth.sendReset(email); setSent('reset') }
      else { await auth.updatePassword(password); setSent('updated'); setTimeout(() => nav('/app', { replace: true }), 1400) }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const google = async () => {
    setError('')
    try { await auth.signInWithGoogle(next) } catch (err: any) { setError(err.message) }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="wash relative flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <Link to="/" className="flex items-center gap-1.5 text-sm text-slate hover:text-amethyst"><ArrowLeft size={15} />Back to site</Link>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <AnimatePresence mode="wait">
            <motion.div key={mode + sent} initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
              {!AUTH_ENABLED ? (
                <div className="card p-7">
                  <div className="grid size-12 place-items-center rounded-card bg-mistv text-amethyst"><Lock size={20} /></div>
                  <h1 className="mt-5 text-[30px]">Accounts aren’t switched on yet</h1>
                  <p className="mt-3 text-sm text-slate">This copy of Rankora has no sign-in service connected, so everything you do is saved in this browser only. The site owner can turn on accounts by adding Supabase keys (see the README).</p>
                  <Link to="/app" className="btn btn-primary mt-6 w-full">Continue as guest <ArrowRight size={16} /></Link>
                </div>
              ) : sent ? (
                <div className="card p-7 text-center">
                  <motion.div initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}
                    className="mx-auto grid size-16 place-items-center rounded-full bg-mistv text-amethyst"><MailCheck size={28} /></motion.div>
                  <h1 className="mt-5 text-[28px]">{sent === 'updated' ? 'Password updated' : 'Check your inbox'}</h1>
                  <p className="mt-3 text-sm text-slate">
                    {sent === 'confirm' && <>We sent a confirmation link to <b className="text-iris">{email}</b>. Click it to activate your account.</>}
                    {sent === 'reset' && <>If an account exists for <b className="text-iris">{email}</b>, a reset link is on its way.</>}
                    {sent === 'updated' && <>Taking you to your workspace…</>}
                  </p>
                  {sent !== 'updated' && <Link to="/login" className="btn btn-ghost mt-6 w-full">Back to log in</Link>}
                </div>
              ) : (
                <>
                  <h1 className="text-[36px] md:text-[42px]">{copy[mode].title}</h1>
                  <p className="mt-3 text-[15px] text-slate">{copy[mode].sub}</p>

                  {(mode === 'login' || mode === 'signup') && GOOGLE_ENABLED && (
                    <>
                      <button type="button" onClick={google} className="btn btn-quiet mt-7 w-full !py-3"><GoogleIcon />Continue with Google</button>
                      <div className="my-6 flex items-center gap-3 text-xs text-ash"><span className="h-px flex-1 bg-mist" />or with email<span className="h-px flex-1 bg-mist" /></div>
                    </>
                  )}

                  <form onSubmit={submit} noValidate className={`space-y-4 ${GOOGLE_ENABLED && (mode === 'login' || mode === 'signup') ? '' : 'mt-8'}`}>
                    {mode === 'signup' && (
                      <Field id="name" label="Full name" icon={<UserIcon size={17} />}>
                        <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" className={inputCls} />
                      </Field>
                    )}
                    {mode !== 'reset' && (
                      <Field id="email" label="Email" icon={<Mail size={17} />}>
                        <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={inputCls} />
                      </Field>
                    )}
                    {mode !== 'forgot' && (
                      <Field id="password" label={mode === 'reset' ? 'New password' : 'Password'} icon={<Lock size={17} />}
                        hint={mode === 'login' && <Link to="/forgot-password" className="text-xs font-medium text-amethyst hover:underline">Forgot password?</Link>}>
                        <input id="password" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'login' ? 'Your password' : 'At least 8 characters'} className={inputCls} />
                        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-card text-ash hover:text-iris">
                          {show ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </Field>
                    )}
                    {(mode === 'signup' || mode === 'reset') && password && (
                      <div>
                        <div className="flex gap-1.5">
                          {[0, 1, 2, 3].map((i) => <motion.span key={i} className="h-1.5 flex-1 rounded-pill" animate={{ backgroundColor: i < s ? sColor[s] : '#edecff' }} />)}
                        </div>
                        <div className="mt-1.5 text-xs" style={{ color: sColor[s] }}>{sLabel[s]}</div>
                      </div>
                    )}
                    {mode === 'signup' && (
                      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate">
                        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[#3e0079]" />
                        <span>I agree to the <a href="#" className="text-amethyst hover:underline">Terms</a> and <a href="#" className="text-amethyst hover:underline">Privacy Policy</a>.</span>
                      </label>
                    )}

                    <AnimatePresence>
                      {error && (
                        <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert"
                          className="rounded-card border border-[#f3c4cc] bg-[#fdf1f3] px-3.5 py-2.5 text-sm text-bad">{error}</motion.p>
                      )}
                    </AnimatePresence>

                    <button disabled={busy} className="btn btn-primary w-full !py-3.5">
                      {busy ? <span className="size-5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <>
                        {mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Update password'}
                        <ArrowRight size={16} />
                      </>}
                    </button>
                  </form>

                  <p className="mt-6 text-center text-sm text-slate">
                    {mode === 'login' && <>New to Rankora? <Link to={`/signup${params.toString() ? `?${params}` : ''}`} className="font-medium text-amethyst hover:underline">Create an account</Link></>}
                    {mode === 'signup' && <>Already have an account? <Link to={`/login${params.toString() ? `?${params}` : ''}`} className="font-medium text-amethyst hover:underline">Log in</Link></>}
                    {(mode === 'forgot' || mode === 'reset') && <Link to="/login" className="font-medium text-amethyst hover:underline">Back to log in</Link>}
                  </p>
                  {mode === 'signup' && <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ash"><Sparkles size={12} />Your audits and keywords stay private to your account.</p>}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <SidePanel />
    </div>
  )
}
