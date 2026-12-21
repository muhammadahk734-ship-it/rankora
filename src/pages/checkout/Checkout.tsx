import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, CreditCard, FlaskConical, Lock, ShieldCheck, Sparkles } from 'lucide-react'
import { lazy, Suspense, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CreditCard3D, brandName, detectBrand, formatCardNumber } from '../../components/CreditCard3D'
import { Logo } from '../../components/Logo'
import { useAuth, type Billing, type PlanId } from '../../lib/auth'
import { PLANS, chargeFor, priceFor, usePlan, type Invoice } from '../../lib/plan'

const CheckoutScene = lazy(() => import('../../components/CheckoutScene'))

/**
 * TEST MODE ONLY. Only well-known public test card numbers are accepted, and nothing leaves the browser:
 * no card data is sent to the server or stored. Real payments need a processor such as Stripe.
 */
const TEST_CARDS: Record<string, 'ok' | 'declined' | 'funds'> = {
  '4242424242424242': 'ok',
  '5555555555554444': 'ok',
  '378282246310005': 'ok',
  '6011111111111117': 'ok',
  '4000000000000002': 'declined',
  '4000000000009995': 'funds',
}

const luhn = (n: string) => {
  let sum = 0
  for (let i = 0; i < n.length; i++) {
    let d = +n[n.length - 1 - i]
    if (i % 2) { d *= 2; if (d > 9) d -= 9 }
    sum += d
  }
  return n.length >= 13 && sum % 10 === 0
}

const COUNTRIES = ['United States', 'United Kingdom', 'Pakistan', 'India', 'Canada', 'Germany', 'France', 'United Arab Emirates', 'Saudi Arabia', 'Australia', 'Other']

const inputCls = 'w-full rounded-card border border-mist bg-white px-3.5 py-3 text-[15px] text-iris outline-none transition placeholder:text-ash focus:border-amethyst focus:ring-4 focus:ring-amethyst/10'

function F({ label, id, children, className = '' }: { label: string; id: string; children: ReactNode; className?: string }) {
  return <div className={className}><label htmlFor={id} className="mb-1.5 block text-sm font-medium text-plum">{label}</label>{children}</div>
}

const STEPS = ['Checking card details', 'Authorizing payment', 'Activating your plan']

export default function Checkout() {
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const { user, upgrade } = useAuth()
  const p = usePlan()
  const plan: PlanId = params.get('plan') === 'agency' ? 'agency' : 'pro'
  const billing: Billing = params.get('billing') === 'monthly' ? 'monthly' : 'yearly'
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); n.set(k, v); setParams(n, { replace: true }) }

  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [country, setCountry] = useState('United States')
  const [zip, setZip] = useState('')
  const [flipped, setFlipped] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState(-1)
  const [done, setDone] = useState<Invoice | null>(null)

  const digits = number.replace(/\D/g, '')
  const brand = detectBrand(digits)
  const amex = brand === 'amex'
  const total = chargeFor(plan, billing)
  const full = PLANS[plan].price * (billing === 'yearly' ? 12 : 1)
  const busy = step >= 0

  const fillTest = () => { setNumber('4242 4242 4242 4242'); setName(name || user?.name || 'Test User'); setExpiry('12/34'); setCvc('123'); setZip('10001'); setError('') }

  const onExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4)
    setExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d)
  }

  const pay = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const [mm, yy] = expiry.split('/').map(Number)
    const expDate = new Date(2000 + (yy || 0), mm || 0, 1)
    if (!luhn(digits)) return setError('That card number isn’t valid. Check the digits and try again.')
    if (!mm || mm > 12 || !yy || expDate <= new Date()) return setError('Enter a valid expiry date in the future (MM/YY).')
    if (cvc.length !== (amex ? 4 : 3)) return setError(`Enter the ${amex ? '4' : '3'}-digit security code.`)
    if (!name.trim()) return setError('Enter the name on the card.')
    if (!zip.trim()) return setError('Enter your ZIP or postal code.')
    const outcome = TEST_CARDS[digits]
    if (!outcome) return setError('Checkout is in test mode, so real cards aren’t accepted and nothing is charged. Use the test card 4242 4242 4242 4242.')

    for (let s = 0; s < STEPS.length; s++) {
      setStep(s)
      await new Promise((r) => setTimeout(r, 750))
      if (s === 1 && outcome !== 'ok') {
        setStep(-1)
        return setError(outcome === 'declined' ? 'Your card was declined. Try a different card.' : 'Your card has insufficient funds. Try a different card.')
      }
    }
    try {
      setDone(await upgrade({ plan, billing, amount: total, brand: brandName[brand], last4: digits.slice(-4) }))
    } catch (err: any) {
      setStep(-1)
      return setError(err.message || 'Couldn’t activate your plan. Nothing was charged — try again.')
    }
    setStep(-1)
    setNumber(''); setCvc('')
  }

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-mist bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-8">
          <Logo to="/app" />
          <span className="flex items-center gap-1.5 text-sm text-slate"><Lock size={14} className="text-good" />Secure checkout</span>
          <Link to="/app/billing" className="hidden items-center gap-1.5 text-sm text-slate hover:text-amethyst sm:flex"><ArrowLeft size={15} />Back</Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 py-8 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:py-12">
        {/* Left: 3D stage + order summary */}
        <section className="relative overflow-hidden rounded-large bg-iris p-6 text-white md:p-9">
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(55% 45% at 25% 15%, #5b2bb5 0%, transparent 70%), radial-gradient(50% 40% at 85% 95%, #7a2f8f 0%, transparent 70%)' }} />
          <div className="absolute inset-0 opacity-90"><Suspense fallback={null}><CheckoutScene /></Suspense></div>
          <div className="relative">
            <span className="pill bg-white/10 text-white"><Sparkles size={13} />Upgrade to {PLANS[plan].name}</span>
            <div className="mt-8 flex justify-center py-4">
              <CreditCard3D number={digits} name={name} expiry={expiry} cvc={cvc} flipped={flipped} />
            </div>

            <div className="mt-8 rounded-card bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-md">
              <div className="flex gap-1 rounded-pill bg-black/20 p-1">
                {(['pro', 'agency'] as const).map((id) => (
                  <button key={id} type="button" onClick={() => set('plan', id)} disabled={busy} className={`relative flex-1 rounded-pill py-1.5 text-sm font-medium ${plan === id ? 'text-iris' : 'text-white/80'}`}>
                    {plan === id && <motion.span layoutId="co-plan" className="absolute inset-0 rounded-pill bg-white" />}
                    <span className="relative">{PLANS[id].name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['monthly', 'yearly'] as const).map((b) => (
                  <button key={b} type="button" onClick={() => set('billing', b)} disabled={busy}
                    className={`rounded-card p-3 text-left ring-1 transition ${billing === b ? 'bg-white/15 ring-lavender' : 'ring-white/15 hover:bg-white/5'}`}>
                    <div className="flex items-center justify-between text-sm font-medium capitalize">{b}{b === 'yearly' && <span className="rounded-pill bg-lavender/30 px-2 py-0.5 text-[10px]">−20%</span>}</div>
                    <div className="mt-1 text-xs text-white/70">${priceFor(plan, b)} / month</div>
                  </button>
                ))}
              </div>
              <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
                {PLANS[plan].features.slice(0, 4).map((f) => <li key={f} className="flex items-center gap-2 text-xs text-white/80"><Check size={13} className="text-lavender" strokeWidth={3} />{f}</li>)}
              </ul>
              <div className="mt-4 space-y-1.5 border-t border-white/15 pt-4 text-sm">
                <div className="flex justify-between text-white/75"><span>{PLANS[plan].name} · {billing === 'yearly' ? '12 months' : '1 month'}</span><span>${full.toFixed(2)}</span></div>
                {billing === 'yearly' && <div className="flex justify-between text-lavender"><span>Yearly discount</span><span>−${(full - total).toFixed(2)}</span></div>}
                <div className="flex justify-between text-white/75"><span>Tax</span><span>$0.00</span></div>
                <div className="flex justify-between pt-1 text-lg font-bold"><span>Due today</span><motion.span key={total} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>${total.toFixed(2)}</motion.span></div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: payment form */}
        <section className="card p-6 md:p-8">
          <div className="flex items-start gap-3 rounded-card border border-[#f1d9a6] bg-[#fff7e8] p-3.5 text-sm text-[#7a5200]">
            <FlaskConical size={18} className="mt-0.5 shrink-0" />
            <div className="flex-1">
              <b>Test mode: no real money is charged.</b> Use card <span className="font-mono">4242 4242 4242 4242</span>, any future date and any CVC. Card details never leave your browser.
              <button type="button" onClick={fillTest} className="ml-1 font-semibold text-amethyst underline-offset-2 hover:underline">Fill test card</button>
            </div>
          </div>

          <h1 className="mt-6 text-[30px]">Payment details</h1>
          {p.inTrial && <p className="mt-1.5 text-sm text-slate">You’re in your free trial. Paying now keeps Pro after the trial ends.</p>}

          <form onSubmit={pay} noValidate className="mt-6 space-y-4">
            <F label="Email" id="co-email"><input id="co-email" value={user?.email ?? ''} readOnly className={`${inputCls} bg-paper text-slate`} /></F>
            <F label="Card number" id="co-num">
              <div className="relative">
                <input id="co-num" inputMode="numeric" autoComplete="off" placeholder="1234 1234 1234 1234" value={formatCardNumber(number)}
                  onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 16))} onFocus={() => setFlipped(false)} className={`${inputCls} pr-24 font-mono tracking-wider`} />
                <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-xs font-semibold text-ash">
                  <CreditCard size={16} />{digits ? brandName[brand] : ''}
                </span>
              </div>
            </F>
            <div className="grid grid-cols-2 gap-3">
              <F label="Expiry" id="co-exp"><input id="co-exp" inputMode="numeric" autoComplete="off" placeholder="MM/YY" value={expiry} onChange={(e) => onExpiry(e.target.value)} onFocus={() => setFlipped(false)} className={`${inputCls} font-mono`} /></F>
              <F label="Security code" id="co-cvc"><input id="co-cvc" inputMode="numeric" autoComplete="off" placeholder={amex ? '1234' : '123'} value={cvc}
                onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, amex ? 4 : 3))} onFocus={() => setFlipped(true)} onBlur={() => setFlipped(false)} className={`${inputCls} font-mono`} /></F>
            </div>
            <F label="Name on card" id="co-name"><input id="co-name" autoComplete="off" placeholder="Alex Morgan" value={name} onChange={(e) => setName(e.target.value)} onFocus={() => setFlipped(false)} className={inputCls} /></F>
            <div className="grid grid-cols-[1.4fr_1fr] gap-3">
              <F label="Country" id="co-country"><select id="co-country" value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></F>
              <F label="ZIP / postal" id="co-zip"><input id="co-zip" autoComplete="postal-code" placeholder="10001" value={zip} onChange={(e) => setZip(e.target.value.slice(0, 10))} className={inputCls} /></F>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert"
                  className="rounded-card border border-[#f3c4cc] bg-[#fdf1f3] px-3.5 py-2.5 text-sm text-bad">{error}</motion.p>
              )}
            </AnimatePresence>

            <button disabled={busy} className="btn btn-primary relative w-full overflow-hidden !py-4 text-base">
              {busy ? (
                <span className="flex items-center gap-2.5"><span className="size-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />{STEPS[step]}…</span>
              ) : <><Lock size={16} />Pay ${total.toFixed(2)}</>}
              {busy && <motion.span className="absolute bottom-0 left-0 h-1 bg-lavender" initial={{ width: '0%' }} animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ash"><ShieldCheck size={13} />Cancel any time from Plan & usage. Prices in USD.</p>
          </form>
        </section>
      </div>

      <AnimatePresence>
        {done && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-iris/50 p-4 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: 0.85, y: 30, rotateX: 20 }} animate={{ scale: 1, y: 0, rotateX: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }} style={{ transformPerspective: 900 }}
              role="dialog" aria-modal="true" aria-labelledby="paid-title" className="relative w-full max-w-md overflow-hidden rounded-large bg-white p-8 text-center shadow-2xl">
              {[...Array(18)].map((_, i) => (
                <motion.span key={i} className="pointer-events-none absolute left-1/2 top-24 size-2 rounded-sm" style={{ background: ['#7d43ff', '#ff66c1', '#ffad74', '#b99aff'][i % 4] }}
                  initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: Math.cos((i / 18) * Math.PI * 2) * 170, y: Math.sin((i / 18) * Math.PI * 2) * 130 + 60, opacity: 0, rotate: 540 }}
                  transition={{ duration: 1.4, ease: 'easeOut', delay: 0.15 }} />
              ))}
              <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.1 }}
                className="beam mx-auto grid size-20 place-items-center rounded-full text-white shadow-[var(--shadow-glow)]"><Check size={38} strokeWidth={3} /></motion.div>
              <h2 id="paid-title" className="mt-6 text-[30px]">Welcome to {PLANS[done.plan].name}!</h2>
              <p className="mt-2 text-sm text-slate">Your plan is active. A receipt is saved in Plan & usage.</p>
              <div className="mt-6 space-y-2 rounded-card bg-paper p-4 text-left text-sm">
                <div className="flex justify-between"><span className="text-ash">Invoice</span><span className="font-mono text-iris">{done.id}</span></div>
                <div className="flex justify-between"><span className="text-ash">Paid with</span><span className="text-iris">{done.brand} •••• {done.last4}</span></div>
                <div className="flex justify-between"><span className="text-ash">Amount</span><span className="font-medium text-iris">${done.amount.toFixed(2)} <span className="text-[10px] text-amethyst">TEST</span></span></div>
              </div>
              <button onClick={() => nav('/app', { replace: true })} className="btn btn-primary mt-7 w-full">Go to dashboard <ArrowRight size={16} /></button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
