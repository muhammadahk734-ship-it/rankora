import { AnimatePresence, motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import {
  ArrowRight, BarChart3, Building2, Check, ChevronDown, FileText, Gauge, Globe2, Layers, LineChart, Newspaper,
  Rocket, Search, ShieldCheck, ShoppingBag, Sparkles, Store, Target, User, Wand2, Zap,
} from 'lucide-react'
import { lazy, Suspense, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DashboardMock } from '../../components/DashboardMock'
import { IntegrationCards, IntegrationsOrbit } from '../../components/Integrations'
import { Footer, Navbar } from '../../components/SiteChrome'
import { Meter, Reveal, ScoreRing, SectionHeading, SeverityIcon } from '../../components/ui'
import { CountUp, Magnetic, ScrollProgress, Spotlight, WordReveal, useNearView } from '../../components/motion'
import { useAuth } from '../../lib/auth'
import { PLANS, TRIAL_DAYS } from '../../lib/plan'

const RankCity3D = lazy(() => import('../../components/RankCity3D'))

const Orb3D = lazy(() => import('../../components/Orb3D'))

/* ---------- small building blocks ---------- */

function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const rx = useMotionValue(0), ry = useMotionValue(0)
  const sx = useSpring(rx, { stiffness: 200, damping: 18 }), sy = useSpring(ry, { stiffness: 200, damping: 18 })
  return (
    <motion.div
      className={`[transform-style:preserve-3d] ${className}`}
      style={{ rotateX: sx, rotateY: sy, transformPerspective: 900 }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 12)
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 12)
      }}
      onMouseLeave={() => { rx.set(0); ry.set(0) }}
    >
      {children}
    </motion.div>
  )
}

function UrlForm({ big }: { big?: boolean }) {
  const nav = useNavigate()
  const [url, setUrl] = useState('')
  const go = (e: FormEvent) => {
    e.preventDefault()
    nav(`/app/audit${url.trim() ? `?url=${encodeURIComponent(url.trim())}` : ''}`)
  }
  return (
    <form onSubmit={go} className={`flex w-full flex-col gap-2 rounded-card bg-white p-2 shadow-[var(--shadow-float)] ring-1 ring-mist sm:flex-row ${big ? 'max-w-xl' : 'max-w-md'}`}>
      <label className="flex flex-1 items-center gap-2.5 px-3">
        <Globe2 size={18} className="shrink-0 text-ash" />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Enter your website URL" aria-label="Website URL"
          className="w-full bg-transparent py-3 text-[15px] text-iris outline-none placeholder:text-ash" />
      </label>
      <Magnetic strength={0.18}><button className="btn btn-primary w-full !py-3">Analyze free <ArrowRight size={16} /></button></Magnetic>
    </form>
  )
}

/* ---------- sections ---------- */

function Hero() {
  return (
    <section className="wash relative overflow-hidden pt-32 pb-10 md:pt-40">
      <Spotlight size={640} />
      <div className="grid-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(60%_60%_at_50%_30%,black,transparent)]" />
      <div className="pointer-events-none absolute -left-40 top-24 h-[420px] w-[620px] rotate-[-12deg] opacity-60 blur-3xl" style={{ background: 'linear-gradient(90deg,#b99aff,#7d43ff 10%,transparent)' }} />
      <div className="container-page relative grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="pill bg-white text-amethyst shadow-[var(--shadow-soft)]">
            <Sparkles size={13} /> New · Content Optimizer with live scoring
          </motion.span>
          <h1 className="mt-6 text-[44px] sm:text-[56px] lg:text-[64px]">
            <WordReveal text="Rank higher with clarity, not guesswork." delay={0.05} wordClass={(w) => (w.startsWith('clarity') ? 'text-beam' : '')} />
          </h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.8 }} className="mt-6 max-w-lg text-[18px] text-slate">
            Rankora audits any page in seconds, uncovers the keywords worth winning, and scores your content before you hit publish — one calm workspace for your whole SEO workflow.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.8 }} className="mt-8">
            <UrlForm big />
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-slate">
              {['No credit card', '27-point audit', 'Results in seconds'].map((t) => (
                <span key={t} className="flex items-center gap-1.5"><Check size={14} className="text-amethyst" />{t}</span>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[540px]">
          <Suspense fallback={<div className="absolute inset-[18%] animate-pulse rounded-full bg-gradient-to-br from-lavender to-violet opacity-40 blur-2xl" />}>
            <Orb3D />
          </Suspense>
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }}
            className="card animate-floaty absolute left-0 top-[14%] flex items-center gap-3 p-3 pr-4 md:-left-4">
            <ScoreRing score={94} size={58} stroke={6} label="" />
            <div><div className="text-[11px] text-ash">SEO score</div><div className="text-sm font-bold text-iris">+31 this month</div></div>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }}
            className="card absolute right-0 top-[52%] w-52 p-3.5 md:-right-2" style={{ animation: 'floaty 7s ease-in-out infinite 1s' }}>
            <div className="mb-2 flex items-center justify-between text-[11px]"><span className="text-ash">Keyword</span><span className="pill pill-accent !py-0.5 !text-[10px]">Easy win</span></div>
            <div className="text-sm font-medium text-iris">seo audit checklist</div>
            <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate"><span>Difficulty 24</span><Meter value={24} color="#1f9d6b" /></div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}
            className="card absolute bottom-[6%] left-[12%] flex items-center gap-2.5 px-3.5 py-2.5" style={{ animation: 'floaty 8s ease-in-out infinite .5s' }}>
            <SeverityIcon s="pass" size={16} /><span className="text-xs font-medium text-iris">Structured data valid</span>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function ProductShot() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const rotateX = useTransform(scrollYProgress, [0, 1], [22, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [0.92, 1])
  const y = useTransform(scrollYProgress, [0, 1], [40, 0])
  return (
    <section className="relative bg-gradient-to-b from-white to-white pb-20">
      <div ref={ref} className="container-page [perspective:1400px]">
        <motion.div style={{ rotateX, scale, y }} className="relative origin-bottom">
          <div className="beam pointer-events-none absolute -inset-x-8 -bottom-10 top-1/3 -z-10 rounded-[40px] opacity-25 blur-3xl" />
          <DashboardMock />
        </motion.div>
      </div>
    </section>
  )
}

function Audience() {
  const items = [
    [Building2, 'Agencies'], [Rocket, 'SaaS teams'], [ShoppingBag, 'E-commerce'], [Newspaper, 'Publishers'],
    [Store, 'Local business'], [User, 'Freelancers'], [Layers, 'Marketplaces'], [Target, 'Growth marketers'],
  ] as const
  const row = [...items, ...items]
  return (
    <section className="border-y border-mist bg-white py-10">
      <p className="text-center text-xs font-medium uppercase tracking-[0.18em] text-ash">Built for teams who live in search</p>
      <div className="relative mt-6 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
        <div className="animate-marquee flex w-max gap-14 hover:[animation-play-state:paused]">
          {row.map(([I, l], i) => (
            <div key={i} className="flex items-center gap-2.5 text-charcoal/80"><I size={22} strokeWidth={1.6} /><span className="font-display text-lg font-semibold">{l}</span></div>
          ))}
        </div>
      </div>
    </section>
  )
}

const FEATURES = [
  { i: Gauge, t: 'Site Audit', d: '27 on-page, technical, social and performance checks with a prioritized fix list for every page.', to: '/app/audit' },
  { i: Search, t: 'Keyword Research', d: 'Expand one seed into hundreds of real search phrases, with intent, difficulty and opportunity scores.', to: '/app/keywords' },
  { i: FileText, t: 'Content Optimizer', d: 'Write with a live score: readability, keyword placement, structure and density as you type.', to: '/app/content' },
  { i: Sparkles, t: 'SERP Preview', d: 'Pixel-accurate desktop and mobile snippets, plus ready-to-paste meta and Open Graph tags.', to: '/app/serp' },
  { i: LineChart, t: 'Reports & History', d: 'Every audit is saved with category scores so you can track progress and share results.', to: '/app/reports' },
  { i: ShieldCheck, t: 'Technical Health', d: 'HTTPS, robots.txt, sitemap, canonical, structured data and indexability — checked automatically.', to: '/app/audit' },
]

function Integrations() {
  return (
    <section id="integrations" className="wash-section relative overflow-hidden py-24">
      <div className="container-page">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
          <Reveal>
            <SectionHeading center={false} tag="Connected" title={<>Powered by the data <span className="text-beam">search runs on</span></>}
              sub="Rankora plugs straight into Google’s own speed, search and AI services, plus trusted open standards, so every score comes from real data, not guesses." />
            <div className="mt-7 flex flex-wrap gap-6 text-sm text-slate">
              <span><b className="block font-display text-[28px] text-iris">10</b>connected services</span>
              <span><b className="block font-display text-[28px] text-iris">7</b>work out of the box</span>
              <span><b className="block font-display text-[28px] text-iris">4</b>Google services</span>
            </div>
          </Reveal>
          <IntegrationsOrbit />
        </div>
        <div className="mt-10"><IntegrationCards /></div>
        <p className="mt-4 text-center text-xs text-ash">Product names are trademarks of their owners. Rankora uses their public services and isn’t affiliated with or endorsed by them.</p>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="wash-section py-24">
      <div className="container-page">
        <Reveal><SectionHeading tag="Everything in one place" title={<>Six tools. One <span className="text-beam">workflow</span>.</>} sub="Stop juggling tabs and spreadsheets. Rankora connects auditing, research and writing so every insight turns into action." /></Reveal>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.t} delay={i * 0.05}>
              <TiltCard className="h-full">
                <Link to={f.to} className="card group relative flex h-full flex-col overflow-hidden p-6 transition-shadow hover:shadow-[var(--shadow-violet)]">
                  <Spotlight size={320} color="rgba(125,67,255,0.12)" />
                  <div className="grid size-11 place-items-center rounded-card bg-mistv text-amethyst transition group-hover:bg-iris group-hover:text-white [transform:translateZ(30px)]"><f.i size={20} /></div>
                  <h3 className="mt-5 text-[22px] [transform:translateZ(20px)]">{f.t}</h3>
                  <p className="mt-3 flex-1 text-[15px] text-slate">{f.d}</p>
                  <span className="mt-5 flex items-center gap-1.5 text-sm font-medium text-amethyst">Open tool <ArrowRight size={14} className="transition group-hover:translate-x-1" /></span>
                </Link>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function DeepDive({ tag, title, text, bullets, visual, flip }: { tag: string; title: ReactNode; text: string; bullets: string[]; visual: ReactNode; flip?: boolean }) {
  return (
    <div className="grid items-center gap-12 py-12 lg:grid-cols-2 lg:gap-20">
      <Reveal className={flip ? 'lg:order-2' : ''}>
        <SectionHeading center={false} tag={tag} title={title} sub={text} />
        <ul className="mt-7 space-y-3">
          {bullets.map((b) => (
            <li key={b} className="flex items-start gap-3 text-[15px] text-charcoal"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-mistv text-amethyst"><Check size={12} strokeWidth={3} /></span>{b}</li>
          ))}
        </ul>
      </Reveal>
      <Reveal delay={0.1} className={flip ? 'lg:order-1' : ''}>
        <div className="relative rounded-large bg-mistv p-5 md:p-8">
          <div className="pointer-events-none absolute inset-0 rounded-large opacity-60" style={{ background: 'radial-gradient(70% 60% at 80% 0%, #d7c6ff, transparent)' }} />
          <TiltCard className="relative">{visual}</TiltCard>
        </div>
      </Reveal>
    </div>
  )
}

function Tools() {
  return (
    <section id="tools" className="bg-white py-16">
      <div className="container-page">
        <DeepDive
          tag="Site Audit"
          title={<>Find what's holding your pages back.</>}
          text="Paste a URL and get a scored, categorized report in seconds — with plain-language advice for every issue."
          bullets={['Meta, content, links, technical, social and performance checks', 'Google PageSpeed Insights: Lighthouse scores and Core Web Vitals', 'Weighted score with per-category breakdown', 'Exact values found on the page, not vague warnings', 'Export to PDF or JSON for clients and teammates']}
          visual={
            <div className="card space-y-2.5 p-5">
              {[['pass', 'HTTPS enabled', 'Secure'], ['fail', 'Meta description', 'Missing'], ['warn', 'Title tag', '68 characters'], ['pass', 'Mobile viewport', 'width=device-width'], ['warn', 'Image alt text', '4 of 12 missing']].map(([s, t, v]) => (
                <div key={t} className="flex items-center gap-3 rounded-card border border-mist px-3.5 py-3">
                  <SeverityIcon s={s as any} />
                  <span className="flex-1 text-sm font-medium text-iris">{t}</span>
                  <span className="text-xs text-ash">{v}</span>
                </div>
              ))}
            </div>
          }
        />
        <DeepDive
          flip
          tag="Keyword Research"
          title={<>Turn one idea into a content roadmap.</>}
          text="Rankora mines live search suggestions to reveal what people actually type, then scores each phrase so you can pick winnable targets."
          bullets={['Hundreds of ideas from a single seed', 'Search intent detected automatically', 'Difficulty and opportunity estimates', 'Questions and topic clusters for content planning']}
          visual={
            <div className="card overflow-hidden">
              <div className="grid grid-cols-[1fr_80px_60px] border-b border-mist px-4 py-3 text-[11px] font-medium uppercase tracking-wide text-slate"><span>Keyword</span><span>Intent</span><span>KD</span></div>
              {[['how to do an seo audit', 'Info', 26], ['seo audit tool free', 'Trans.', 48], ['best seo audit software', 'Comm.', 71], ['seo audit checklist pdf', 'Info', 19], ['technical seo audit', 'Info', 57]].map(([k, i, d], idx) => (
                <div key={k as string} className={`grid grid-cols-[1fr_80px_60px] items-center border-b border-mist px-4 py-3 text-sm last:border-0 ${idx % 2 ? 'bg-paper' : ''}`}>
                  <span className="truncate pr-2 font-medium text-iris">{k}</span>
                  <span><span className="pill pill-accent !py-0.5">{i}</span></span>
                  <span className="flex items-center gap-1.5 text-slate"><span className="size-2 rounded-full" style={{ background: (d as number) < 30 ? '#1f9d6b' : (d as number) < 55 ? '#7d43ff' : '#c98a0b' }} />{d}</span>
                </div>
              ))}
            </div>
          }
        />
        <DeepDive
          tag="Content Optimizer"
          title={<>Write content that's built to rank.</>}
          text="A focused editor that grades your draft live against the on-page signals that matter — so you publish with confidence."
          bullets={['Live 0–100 content score', 'Flesch readability and sentence analysis', 'Keyword placement and density guidance', 'Save drafts and compare versions']}
          visual={
            <div className="card grid gap-5 p-5 sm:grid-cols-[1fr_auto]">
              <div className="space-y-2.5">
                <div className="h-3 w-3/4 rounded-pill bg-iris/80" />
                <div className="h-2 w-full rounded-pill bg-mist" /><div className="h-2 w-11/12 rounded-pill bg-mist" /><div className="h-2 w-4/5 rounded-pill bg-mist" />
                <div className="h-2.5 w-1/2 rounded-pill bg-plum/60 !mt-5" />
                <div className="h-2 w-full rounded-pill bg-mist" /><div className="h-2 w-10/12 rounded-pill bg-mistv" /><div className="h-2 w-9/12 rounded-pill bg-mist" />
              </div>
              <div className="flex flex-col items-center gap-3 border-mist sm:border-l sm:pl-5">
                <ScoreRing score={87} size={96} stroke={8} />
                <div className="space-y-1.5 text-[11px]">
                  {['Keyword in title', 'Readability 64', 'Density 1.4%'].map((t) => <div key={t} className="flex items-center gap-1.5 text-slate"><Check size={12} className="text-good" />{t}</div>)}
                </div>
              </div>
            </div>
          }
        />
      </div>
    </section>
  )
}

function RankCity() {
  const { ref, near, visible } = useNearView<HTMLDivElement>()
  const stats = [
    { n: 27, s: '', l: 'checks per audit' },
    { n: 250, s: '+', l: 'keyword ideas per search' },
    { n: 4, s: '', l: 'Google Lighthouse scores' },
  ]
  return (
    <section className="relative overflow-hidden bg-iris py-24 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-80" style={{ background: 'radial-gradient(50% 60% at 25% 40%, #4b1f96 0%, transparent 70%), radial-gradient(40% 50% at 90% 10%, #6b2a86 0%, transparent 70%)' }} />
      <div className="grid-dots pointer-events-none absolute inset-0 opacity-20 [filter:invert(1)]" />
      <div className="container-page relative grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div ref={ref} className="relative aspect-[4/3] w-full overflow-hidden rounded-large bg-gradient-to-b from-[#f7f3ff] to-[#e6dcff] shadow-[var(--shadow-glow)]">
          {near && <Suspense fallback={null}><RankCity3D active={visible} /></Suspense>}
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-pill bg-white/90 px-3 py-1.5 text-xs font-medium text-iris shadow-[var(--shadow-soft)] backdrop-blur">
            <span className="size-2 animate-pulse rounded-full bg-good" />Scanning 40 keywords
          </div>
        </div>
        <Reveal>
          <span className="pill bg-white/10 text-lavender">See it in 3D</span>
          <h2 className="mt-5 text-[34px] !text-white md:text-[48px]">Watch your rankings take shape.</h2>
          <p className="mt-5 max-w-md text-[17px] text-white/70">Every bar is a keyword, and its height is its opportunity. Rankora’s lens scans your topic and lights up where you can win.</p>
          <div className="mt-9 grid grid-cols-3 gap-4">
            {stats.map((x) => (
              <div key={x.l} className="rounded-card bg-white/[0.07] p-4 ring-1 ring-white/10">
                <div className="font-display text-[34px] text-white"><CountUp to={x.n} suffix={x.s} /></div>
                <div className="mt-1 text-xs text-white/60">{x.l}</div>
              </div>
            ))}
          </div>
          <Magnetic className="mt-9"><Link to="/app/keywords" className="btn bg-white text-iris hover:bg-mistv">Try keyword research <ArrowRight size={16} /></Link></Magnetic>
        </Reveal>
      </div>
    </section>
  )
}

function How() {
  const steps = [
    { i: Globe2, t: 'Enter a URL or seed keyword', d: 'Start with a page you want to improve or a topic you want to own.' },
    { i: Zap, t: 'Get instant, scored insights', d: 'Rankora crawls, measures and prioritizes in seconds — no setup needed.' },
    { i: Wand2, t: 'Fix, write and track', d: 'Follow the action list, optimize content and watch your score climb.' },
  ]
  return (
    <section id="how" className="wash-section py-24">
      <div className="container-page">
        <Reveal><SectionHeading tag="How it works" title="From URL to action plan in three steps." /></Reveal>
        <div className="relative mt-14 grid gap-5 md:grid-cols-3">
          <motion.div initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true, margin: '-120px' }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} className="pointer-events-none absolute left-[16%] right-[16%] top-11 hidden h-px origin-left bg-gradient-to-r from-transparent via-lavender to-transparent md:block" />
          {steps.map((s, i) => (
            <Reveal key={s.t} delay={i * 0.1}>
              <div className="card relative h-full p-7 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-card bg-iris text-white shadow-[var(--shadow-glow)]"><s.i size={22} /></div>
                <div className="mt-2 text-xs font-bold text-lavender">STEP {i + 1}</div>
                <h3 className="mt-3 text-[22px]">{s.t}</h3>
                <p className="mt-3 text-[15px] text-slate">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function Pricing() {
  const [yearly, setYearly] = useState(true)
  const { user } = useAuth()
  const plans = (['free', 'pro', 'agency'] as const).map((id) => ({
    id, n: PLANS[id].name, p: PLANS[id].price, d: PLANS[id].tagline, f: PLANS[id].features, hot: id === 'pro',
    cta: id === 'free' ? 'Start free' : id === 'pro' ? `Start ${TRIAL_DAYS}-day free trial` : 'Choose Agency',
  }))
  const ctaTo = (id: string) => {
    if (id === 'free' || (id === 'pro' && !user)) return user ? '/app' : '/signup'
    const co = `/checkout?plan=${id}&billing=${yearly ? 'yearly' : 'monthly'}`
    return user ? co : `/signup?next=${encodeURIComponent(co)}`
  }
  return (
    <section id="pricing" className="bg-white py-24">
      <div className="container-page">
        <Reveal><SectionHeading tag="Pricing" title="Simple plans that scale with you." sub={`Every new account gets ${TRIAL_DAYS} days of full Pro, free. Upgrade when you're ready.`} /></Reveal>
        <div className="mt-8 flex justify-center">
          <div className="inline-flex rounded-pill bg-paper p-1 ring-1 ring-mist">
            {[['Monthly', false], ['Yearly', true]].map(([l, v]) => (
              <button key={l as string} onClick={() => setYearly(v as boolean)} className={`relative rounded-pill px-5 py-2 text-sm font-medium transition ${yearly === v ? 'text-white' : 'text-plum'}`}>
                {yearly === v && <motion.span layoutId="billing" className="absolute inset-0 rounded-pill bg-iris" />}
                <span className="relative">{l as string}{v ? <span className={`ml-1.5 text-[11px] ${yearly ? 'text-lavender' : 'text-amethyst'}`}>−20%</span> : null}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {plans.map((p, i) => (
            <Reveal key={p.n} delay={i * 0.08}>
              <div className={`relative flex h-full flex-col rounded-card p-7 ${p.hot ? 'bg-iris text-white shadow-[var(--shadow-glow)]' : 'card'}`}>
                {p.hot && <span className="beam absolute -top-3 left-7 rounded-pill px-3 py-1 text-xs font-bold text-white">Most popular</span>}
                <h3 className={`text-[24px] ${p.hot ? '!text-white' : ''}`}>{p.n}</h3>
                <p className={`mt-2 text-sm ${p.hot ? 'text-white/70' : 'text-slate'}`}>{p.d}</p>
                <div className="mt-6 flex items-end gap-1.5">
                  <span className={`font-display text-[52px] leading-none ${p.hot ? 'text-white' : 'text-iris'}`}>${yearly ? Math.round(p.p * 0.8) : p.p}</span>
                  <span className={`pb-1.5 text-sm ${p.hot ? 'text-white/60' : 'text-ash'}`}>/ month</span>
                </div>
                <ul className="mt-7 flex-1 space-y-3">
                  {p.f.map((f) => (
                    <li key={f} className={`flex items-center gap-2.5 text-sm ${p.hot ? 'text-white/90' : 'text-charcoal'}`}><Check size={15} className={p.hot ? 'text-lavender' : 'text-amethyst'} strokeWidth={2.6} />{f}</li>
                  ))}
                </ul>
                <Link to={ctaTo(p.id)} className={`btn mt-8 w-full ${p.hot ? 'bg-white text-iris hover:bg-mistv' : 'btn-ghost'}`}>{p.cta}</Link>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function FAQ() {
  const qs = [
    ['How does the site audit work?', 'Rankora fetches your page the way a search crawler does, parses its HTML, checks robots.txt and your sitemap, and runs 27 weighted checks across meta, content, links, technical, social and performance. Each check comes with the exact value found and a recommended fix. Speed data comes from Google PageSpeed Insights: Lighthouse lab scores plus real-user Core Web Vitals.'],
    ['Where does keyword data come from?', 'Keyword ideas come from live search autocomplete suggestions — real phrases people type. Interest, difficulty and opportunity are Rankora estimates derived from suggestion prominence, phrase length and intent, designed to help you prioritize rather than to replace paid volume databases.'],
    ['Is my data private?', 'Audits and drafts are stored in your browser by default. Nothing you write in the Content Optimizer leaves your device.'],
    ['Can I audit any website?', 'Any publicly reachable http(s) page. Private network addresses are blocked for security, and sites that block automated requests may return limited results.'],
    ['Can I cancel at any time?', 'Yes. Plans are month-to-month or yearly, and you can downgrade to Starter whenever you like.'],
  ]
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" className="wash-section py-24">
      <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal><SectionHeading center={false} tag="FAQ" title="Questions, answered." sub="Can't find what you're looking for? Our team replies within a business day." /></Reveal>
        <div className="space-y-3">
          {qs.map(([q, a], i) => (
            <div key={q} className="card overflow-hidden">
              <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left" aria-expanded={open === i}>
                <span className="text-[16px] font-medium text-iris">{q}</span>
                <ChevronDown size={18} className={`shrink-0 text-amethyst transition ${open === i ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}>
                    <p className="px-6 pb-6 text-[15px] text-slate">{a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function CTA() {
  return (
    <section className="bg-white py-24">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-large bg-iris px-6 py-16 text-center md:py-20">
          <div className="beam pointer-events-none absolute -top-40 left-1/2 h-80 w-[680px] -translate-x-1/2 rounded-full opacity-40 blur-3xl" />
          <div className="grid-dots pointer-events-none absolute inset-0 opacity-30 [filter:invert(1)]" />
          <div className="relative">
            <BarChart3 className="mx-auto text-lavender" size={34} />
            <h2 className="mx-auto mt-6 max-w-2xl text-[36px] !text-white md:text-[52px]">See your SEO score in under 10 seconds.</h2>
            <p className="mx-auto mt-5 max-w-lg text-[17px] text-white/70">Free forever on Starter. No credit card, no install — just paste a URL.</p>
            <div className="mt-9 flex justify-center"><UrlForm big /></div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <ScrollProgress />
      <Navbar />
      <main>
        <Hero />
        <ProductShot />
        <Audience />
        <Integrations />
        <Features />
        <RankCity />
        <Tools />
        <How />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </>
  )
}
