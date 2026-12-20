import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Crown, Gift, Lock, Sparkles, X, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { displayName, useAuth } from '../lib/auth'
import { FEATURES, PLANS, TRIAL_DAYS, formatLeft, usePlan, type Feature } from '../lib/plan'

/** Shown in place of a tool's result when today's allowance is used up (or the feature isn't in the plan). */
export function LimitNotice({ feature, compact }: { feature: Feature; compact?: boolean }) {
  const p = usePlan()
  const locked = p.limits[feature] === 0
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={`relative overflow-hidden rounded-card bg-iris text-white ${compact ? 'p-5' : 'p-7'}`}>
      <div className="beam pointer-events-none absolute -right-16 -top-16 size-48 rounded-full opacity-40 blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-5">
        <div className="grid size-12 shrink-0 place-items-center rounded-card bg-white/10"><Lock size={20} /></div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[20px] !text-white">
            {locked ? `${FEATURES[feature].label} are a Pro feature` : `You’ve used all ${p.limits[feature]} ${FEATURES[feature].unit} for today`}
          </h3>
          <p className="mt-1 text-sm text-white/70">
            {locked ? 'Upgrade to Pro to run Google PageSpeed and Core Web Vitals on any page.' : `Your ${p.label} allowance resets in ${formatLeft(p.resetsInMs)}. Upgrade for up to ${PLANS.pro.limits[feature]} a day.`}
          </p>
        </div>
        <Link to="/checkout?plan=pro" className="btn bg-white text-iris hover:bg-mistv">Upgrade to Pro <ArrowRight size={15} /></Link>
      </div>
    </motion.div>
  )
}

export function UsageBar({ feature, dark }: { feature: Feature; dark?: boolean }) {
  const p = usePlan()
  const limit = p.limits[feature]
  const used = p.usage[feature]
  const pct = limit ? Math.min(100, (used / limit) * 100) : 100
  const color = !limit ? '#9491a1' : pct >= 90 ? '#d1435b' : pct >= 70 ? '#c98a0b' : undefined
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className={dark ? 'text-white/80' : 'font-medium text-plum'}>{FEATURES[feature].label}</span>
        <span className={dark ? 'text-xs text-white/60' : 'text-xs text-ash'}>{limit ? `${used} / ${limit}` : 'Pro only'}</span>
      </div>
      <div className={`mt-1.5 h-2 overflow-hidden rounded-pill ${dark ? 'bg-white/10' : 'bg-mistv'}`}>
        <motion.div className="h-full rounded-pill bg-gradient-to-r from-lavender to-violet" style={color ? { background: color } : undefined}
          initial={{ width: 0 }} animate={{ width: `${limit ? pct : 100}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      </div>
    </div>
  )
}

export function PlanWidget({ onNav }: { onNav?: () => void }) {
  const p = usePlan()
  return (
    <div className="relative overflow-hidden rounded-card bg-iris p-4 text-white">
      <div className="beam pointer-events-none absolute -right-10 -top-10 size-28 rounded-full opacity-50 blur-2xl" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-bold">{p.paid ? <Crown size={14} className="text-lavender" /> : p.inTrial ? <Gift size={14} className="text-lavender" /> : <Zap size={14} />}{p.label}</span>
          {p.inTrial && <span className="rounded-pill bg-white/15 px-2 py-0.5 text-[11px]">{formatLeft(p.trialLeftMs)} left</span>}
        </div>
        {p.inTrial && (
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-pill bg-white/15">
            <div className="h-full rounded-pill bg-gradient-to-r from-lavender to-white" style={{ width: `${(1 - p.trialProgress) * 100}%` }} />
          </div>
        )}
        <div className="mt-3"><UsageBar feature="audits" dark /></div>
        <p className="mt-3 text-xs text-white/70">
          {p.paid ? 'Thanks for supporting Rankora.' : p.inTrial ? 'Everything is unlocked during your trial.' : 'Upgrade for PageSpeed and 30× more audits.'}
        </p>
        <Link to={p.paid ? '/app/billing' : '/checkout?plan=pro'} onClick={onNav} className="mt-3 inline-flex rounded-card bg-white px-3 py-1.5 text-xs font-medium text-iris">
          {p.paid ? 'Manage plan' : 'Upgrade to Pro'}
        </Link>
      </div>
    </div>
  )
}

/** Slim banner on the dashboard: trial countdown or "trial ended". */
export function TrialBanner() {
  const p = usePlan()
  if (p.paid) return null
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
      className={`mb-5 flex flex-wrap items-center gap-3 rounded-card px-4 py-3 text-sm ring-1 ${p.inTrial ? 'bg-gradient-to-r from-mistv via-white to-mistv text-iris ring-lavender/60' : 'bg-[#fff7e8] text-[#7a5200] ring-[#f1d9a6]'}`}>
      <span className={`grid size-8 place-items-center rounded-full ${p.inTrial ? 'beam text-white' : 'bg-[#f5e2b8]'}`}>{p.inTrial ? <Gift size={15} /> : <Zap size={15} />}</span>
      {p.inTrial ? (
        <span className="flex-1"><b>Pro trial: 100% of Pro is unlocked.</b> {formatLeft(p.trialLeftMs)} left of your {TRIAL_DAYS}-day free trial.</span>
      ) : (
        <span className="flex-1"><b>Your Pro trial has ended.</b> You’re on Starter now: {PLANS.free.limits.audits} audits and {PLANS.free.limits.keywords} keyword searches a day.</span>
      )}
      <Link to="/app/billing" className="font-medium text-amethyst hover:underline">See usage</Link>
      <Link to="/checkout?plan=pro" className="btn btn-primary btn-sm">Upgrade <ArrowRight size={14} /></Link>
    </motion.div>
  )
}

/** One-time welcome when a new account first opens the dashboard. */
export function WelcomeTrial() {
  const { user } = useAuth()
  const p = usePlan()
  const k = `rankora:welcomed:${user?.id}`
  const [open, setOpen] = useState(false)
  useEffect(() => { if (user && p.inTrial && !localStorage.getItem(k)) setOpen(true) }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { localStorage.setItem(k, '1'); setOpen(false) }
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] grid place-items-center bg-iris/40 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="welcome-title" onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 30, scale: 0.94, rotateX: 12 }} animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }} exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22 }} style={{ transformPerspective: 900 }}
            className="relative w-full max-w-md overflow-hidden rounded-large bg-white shadow-2xl">
            <div className="relative h-36 overflow-hidden bg-iris">
              <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 80% at 30% 20%, #7d43ff 0%, transparent 70%), radial-gradient(50% 60% at 85% 90%, #ff66c1 0%, transparent 70%)' }} />
              {[...Array(14)].map((_, i) => (
                <motion.span key={i} className="absolute size-2 rounded-sm" style={{ left: `${(i * 7.3) % 100}%`, background: ['#b99aff', '#ff66c1', '#ffad74', '#fff'][i % 4] }}
                  initial={{ y: -20, rotate: 0, opacity: 0 }} animate={{ y: 160, rotate: 360, opacity: [0, 1, 1, 0] }} transition={{ duration: 2.4, delay: i * 0.12, repeat: Infinity, repeatDelay: 1.5 }} />
              ))}
              <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.2, type: 'spring', stiffness: 260, damping: 12 }}
                className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-card bg-white text-amethyst shadow-xl"><Gift size={28} /></motion.div>
              <button onClick={close} aria-label="Close" className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><X size={16} /></button>
            </div>
            <div className="p-7">
              <span className="pill pill-accent"><Sparkles size={12} />{TRIAL_DAYS}-day Pro trial started</span>
              <h2 id="welcome-title" className="mt-4 text-[28px]">Welcome, {displayName(user).split(' ')[0]}! Everything is unlocked.</h2>
              <p className="mt-2 text-sm text-slate">For the next {TRIAL_DAYS} days you get 100% of Pro: no card needed. After that you’ll move to Starter unless you upgrade.</p>
              <ul className="mt-5 space-y-2">
                {PLANS.pro.features.slice(0, 4).map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-charcoal"><span className="grid size-5 place-items-center rounded-full bg-mistv text-amethyst"><Check size={12} strokeWidth={3} /></span>{f}</li>
                ))}
              </ul>
              <button onClick={close} className="btn btn-primary mt-7 w-full">Start exploring <ArrowRight size={16} /></button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
