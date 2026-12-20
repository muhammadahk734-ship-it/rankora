import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { AUTH_ENABLED, displayName, useAuth } from '../lib/auth'

const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#tools', label: 'Tools' },
  { href: '#how', label: 'How it works' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#faq', label: 'FAQ' },
]

export function Navbar() {
  const { user } = useAuth()
  const loginTo = AUTH_ENABLED ? '/login' : '/app'
  const signupTo = AUTH_ENABLED ? '/signup' : '/app'
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 12)
    f(); window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:pt-4">
      <nav className={`container-page flex items-center justify-between rounded-card bg-white/90 py-2.5 backdrop-blur-xl transition-shadow duration-300 md:!px-4 ${scrolled ? 'shadow-[var(--shadow-float)] ring-1 ring-mist/70' : 'shadow-[var(--shadow-soft)]'}`}>
        <Logo />
        <ul className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <li key={n.href}><a href={n.href} className="rounded-pill px-4 py-2 text-sm font-medium text-plum transition hover:bg-mistv">{n.label}</a></li>
          ))}
        </ul>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <Link to="/app" className="btn btn-primary btn-sm">
              <span className="grid size-6 place-items-center rounded-full bg-white/20 text-[11px] font-bold">{displayName(user)[0]?.toUpperCase()}</span>
              Open workspace <ArrowRight size={15} />
            </Link>
          ) : (<>
            <Link to={loginTo} className="rounded-pill px-4 py-2 text-sm font-medium text-plum hover:bg-mistv">Log in</Link>
            <Link to={signupTo} className="btn btn-primary btn-sm">Start free <ArrowRight size={15} /></Link>
          </>)}
        </div>
        <button className="grid size-10 place-items-center rounded-card text-iris lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="container-page card mt-2 flex flex-col gap-1 p-3 lg:hidden">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-card px-3 py-3 text-sm font-medium text-plum hover:bg-mistv">{n.label}</a>
            ))}
            {user ? <Link to="/app" className="btn btn-primary btn-sm mt-2">Open workspace</Link> : (<>
              <Link to={loginTo} className="btn btn-ghost btn-sm mt-2">Log in</Link>
              <Link to={signupTo} className="btn btn-primary btn-sm">Start free</Link>
            </>)}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

export function Footer() {
  const cols = [
    { h: 'Product', l: [['Site Audit', '/app/audit'], ['Keyword Research', '/app/keywords'], ['Content Optimizer', '/app/content'], ['SERP Preview', '/app/serp']] },
    { h: 'Resources', l: [['How it works', '#how'], ['Pricing', '#pricing'], ['FAQ', '#faq'], ['SEO checklist', '/app/audit']] },
    { h: 'Company', l: [['About', '#'], ['Careers', '#'], ['Contact', '#'], ['Press kit', '#']] },
    { h: 'Legal', l: [['Privacy', '#'], ['Terms', '#'], ['Security', '#'], ['Cookies', '#']] },
  ]
  return (
    <footer className="border-t border-mist bg-white">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-slate">The complete SEO workspace — audit, research, write and preview, all in one calm interface.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <h4 className="text-xs font-bold uppercase tracking-wider text-plum">{c.h}</h4>
            <ul className="mt-4 space-y-2.5">
              {c.l.map(([t, h]) => (
                <li key={t}>{h.startsWith('/') ? <Link to={h} className="text-sm text-slate hover:text-amethyst">{t}</Link> : <a href={h} className="text-sm text-slate hover:text-amethyst">{t}</a>}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-mist">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-6 text-xs text-ash md:flex-row">
          <span>© {new Date().getFullYear()} Rankora. All rights reserved.</span>
          <span>Made for people who care about search.</span>
        </div>
      </div>
    </footer>
  )
}
