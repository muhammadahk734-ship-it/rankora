import { motion } from 'framer-motion'
import { ArrowRight, Check, Crown, Gift, Receipt, Zap } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { UsageBar } from '../../components/PlanUI'
import { useAuth, type Billing as BillingCycle, type PlanId } from '../../lib/auth'
import { FEATURES, PLANS, TRIAL_DAYS, formatLeft, listInvoices, priceFor, usePlan, type Feature } from '../../lib/plan'
import { PageHeader } from './AppLayout'

export default function Billing() {
  const { user, setPlan } = useAuth()
  const p = usePlan()
  const [cycle, setCycle] = useState<BillingCycle>(user?.billing ?? 'yearly')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const invoices = user ? listInvoices(user.id) : []
  const renews = user?.planSince ? new Date(new Date(user.planSince).getTime() + (user.billing === 'yearly' ? 365 : 30) * 86_400_000) : null

  return (
    <>
      <PageHeader title="Plan & usage" sub="Your plan, today’s usage and billing history." />

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-large bg-iris p-7 text-white">
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(50% 70% at 85% 10%, #7d43ff 0%, transparent 70%), radial-gradient(40% 60% at 10% 100%, #7a2f8f 0%, transparent 70%)' }} />
          <div className="relative">
            <span className="pill bg-white/10 text-white">{p.paid ? <Crown size={13} /> : p.inTrial ? <Gift size={13} /> : <Zap size={13} />}Current plan</span>
            <h2 className="mt-4 text-[40px] !text-white">{p.label}</h2>
            {p.inTrial && (<>
              <p className="mt-2 text-white/75">100% of Pro is unlocked. <b className="text-white">{formatLeft(p.trialLeftMs)}</b> left of your {TRIAL_DAYS}-day trial, then you move to Starter.</p>
              <div className="mt-5 h-2.5 overflow-hidden rounded-pill bg-white/10">
                <motion.div className="h-full rounded-pill bg-gradient-to-r from-lavender to-white" initial={{ width: 0 }} animate={{ width: `${(1 - p.trialProgress) * 100}%` }} transition={{ duration: 1 }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-white/60"><span>Started {new Date(user!.createdAt).toLocaleDateString()}</span><span>Ends {new Date(p.trialEndsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span></div>
            </>)}
            {p.trialEnded && <p className="mt-2 text-white/75">Your free Pro trial has ended. Starter is free forever — upgrade any time for more.</p>}
            {p.paid && <p className="mt-2 text-white/75">Billed {user?.billing}{renews ? <> · renews on <b className="text-white">{renews.toLocaleDateString()}</b></> : null}</p>}
            <div className="mt-7 flex flex-wrap gap-2">
              {!p.paid && <Link to={`/checkout?plan=pro&billing=${cycle}`} className="btn bg-white text-iris hover:bg-mistv">Upgrade to Pro <ArrowRight size={15} /></Link>}
              {p.paid === 'pro' && <Link to={`/checkout?plan=agency&billing=${cycle}`} className="btn bg-white text-iris hover:bg-mistv">Upgrade to Agency <ArrowRight size={15} /></Link>}
              {p.paid && (
                <button onClick={async () => { if (!confirmCancel) return setConfirmCancel(true); await setPlan('free'); setConfirmCancel(false) }}
                  className="btn border border-white/25 text-white hover:bg-white/10">{confirmCancel ? 'Click again to cancel' : 'Cancel plan'}</button>
              )}
            </div>
          </div>
        </motion.div>

        <div className="card-line p-6">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[20px]">Today’s usage</h3>
            <span className="text-xs text-ash">Resets in {formatLeft(p.resetsInMs)}</span>
          </div>
          <div className="mt-5 space-y-5">
            {(Object.keys(FEATURES) as Feature[]).map((f) => <UsageBar key={f} feature={f} />)}
          </div>
          <p className="mt-5 text-xs text-ash">Keyword ideas per search: {p.ideas}. Content optimizer and SERP preview are unlimited on every plan.</p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
        <h3 className="text-[24px]">Plans</h3>
        <div className="inline-flex rounded-pill bg-white p-1 ring-1 ring-mist">
          {(['monthly', 'yearly'] as const).map((c) => (
            <button key={c} onClick={() => setCycle(c)} className={`relative rounded-pill px-4 py-1.5 text-sm font-medium capitalize ${cycle === c ? 'text-white' : 'text-plum'}`}>
              {cycle === c && <motion.span layoutId="bill-cycle" className="absolute inset-0 rounded-pill bg-iris" />}
              <span className="relative">{c}{c === 'yearly' && <span className="ml-1 text-[11px] opacity-80">−20%</span>}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {(Object.keys(PLANS) as PlanId[]).map((id, i) => {
          const pl = PLANS[id]
          const current = p.paid ? p.paid === id : id === 'free' && p.trialEnded
          const trialing = p.inTrial && id === 'pro'
          return (
            <motion.div key={id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} whileHover={{ y: -4 }}
              className={`card flex flex-col p-6 ${id === 'pro' ? 'ring-2 ring-amethyst/40' : ''}`}>
              <div className="flex items-center justify-between"><h4 className="text-[22px]">{pl.name}</h4>{current && <span className="pill pill-accent">Current</span>}{trialing && <span className="pill beam text-white">On trial</span>}</div>
              <p className="mt-1 text-sm text-slate">{pl.tagline}</p>
              <div className="mt-4 flex items-end gap-1"><span className="font-display text-[40px] leading-none text-iris">${priceFor(id, cycle)}</span><span className="pb-1 text-sm text-ash">/ month</span></div>
              <ul className="mt-5 flex-1 space-y-2">
                {pl.features.map((f) => <li key={f} className="flex items-center gap-2 text-sm text-charcoal"><Check size={14} className="text-amethyst" strokeWidth={2.6} />{f}</li>)}
              </ul>
              {id === 'free' ? (
                <div className="mt-6 text-center text-sm text-ash">{current ? 'You’re on Starter' : p.inTrial ? 'You’ll move here after your trial' : 'Included free'}</div>
              ) : current ? (
                <button disabled className="btn btn-ghost mt-6 w-full opacity-60">Current plan</button>
              ) : (
                <Link to={`/checkout?plan=${id}&billing=${cycle}`} className={`btn mt-6 w-full ${id === 'pro' ? 'btn-primary' : 'btn-ghost'}`}>Choose {pl.name}</Link>
              )}
            </motion.div>
          )
        })}
      </div>

      <div className="card-line mt-10 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-mist px-5 py-4"><Receipt size={17} className="text-amethyst" /><h3 className="text-[20px]">Billing history</h3></div>
        {invoices.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ash">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wider text-ash"><th className="px-5 py-3">Invoice</th><th>Date</th><th>Plan</th><th>Card</th><th className="px-5 text-right">Amount</th></tr></thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-t border-mist">
                    <td className="px-5 py-3 font-mono text-xs text-iris">{inv.id}</td>
                    <td className="text-slate">{new Date(inv.at).toLocaleDateString()}</td>
                    <td className="text-iris">{PLANS[inv.plan].name} · {inv.billing}</td>
                    <td className="text-slate">{inv.brand} •••• {inv.last4}</td>
                    <td className="px-5 text-right font-medium text-iris">${inv.amount.toFixed(2)} <span className="ml-1 rounded-pill bg-mistv px-2 py-0.5 text-[10px] text-amethyst">TEST</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
