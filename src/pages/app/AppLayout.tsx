import { AnimatePresence, motion } from 'framer-motion'
import { BarChart3, ChevronDown, FileText, Gauge, HelpCircle, LayoutGrid, LogIn, LogOut, Menu, Search, Sparkles, X } from 'lucide-react'
import { AUTH_ENABLED, displayName, useAuth } from '../../lib/auth'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '../../components/Logo'

const NAV = [
  { to: '/app', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/app/audit', label: 'Site Audit', icon: Gauge },
  { to: '/app/keywords', label: 'Keyword Research', icon: Search },
  { to: '/app/content', label: 'Content Optimizer', icon: FileText },
  { to: '/app/serp', label: 'SERP Preview', icon: Sparkles },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
]

function Sidebar({ onNav }: { onNav?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-6"><Logo to="/" /></div>
      <div className="px-3">
        <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-ash">Workspace</div>
        <nav className="space-y-0.5">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={onNav}
              className={({ isActive }) => `group relative flex items-center gap-3 rounded-card px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-mistv text-amethyst' : 'text-plum hover:bg-paper'}`}>
              {({ isActive }) => (<>
                {isActive && <motion.span layoutId="side-active" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-amethyst" />}
                <n.icon size={18} strokeWidth={isActive ? 2.2 : 1.8} />{n.label}
              </>)}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="mt-auto p-4">
        <div className="relative overflow-hidden rounded-card bg-iris p-4 text-white">
          <div className="beam pointer-events-none absolute -right-10 -top-10 size-28 rounded-full opacity-50 blur-2xl" />
          <div className="relative">
            <div className="text-sm font-bold">Upgrade to Pro</div>
            <p className="mt-1 text-xs text-white/70">Unlimited audits, exports and saved keyword lists.</p>
            <Link to="/" className="mt-3 inline-flex rounded-card bg-white px-3 py-1.5 text-xs font-medium text-iris">See plans</Link>
          </div>
        </div>
        <Link to="/" className="mt-3 flex items-center gap-2 px-2 text-xs text-slate hover:text-amethyst"><HelpCircle size={14} />Help & FAQ</Link>
      </div>
    </div>
  )
}

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const current = NAV.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  return (
    <div className="min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-mist bg-white lg:block"><Sidebar /></aside>
      <AnimatePresence>
        {open && (<>
          <motion.div className="fixed inset-0 z-40 bg-iris/30 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside className="fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-xl lg:hidden" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', damping: 28, stiffness: 260 }}>
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 grid size-9 place-items-center rounded-card text-slate" aria-label="Close menu"><X size={18} /></button>
            <Sidebar onNav={() => setOpen(false)} />
          </motion.aside>
        </>)}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-mist bg-white/85 px-4 backdrop-blur-xl md:px-8 print:hidden">
          <button onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-card text-iris lg:hidden" aria-label="Open menu"><Menu size={20} /></button>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-ash">Workspace</span><span className="text-smoke">/</span><span className="font-medium text-iris">{current?.label ?? 'Overview'}</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="pill pill-accent hidden sm:inline-flex">Starter plan</span>
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto max-w-[1240px] px-4 py-8 md:px-8">
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  )
}

function UserMenu() {
  const { user, signOut } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('[data-usermenu]')) setOpen(false) }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  const name = user ? displayName(user) : 'Guest'
  return (
    <div className="relative" data-usermenu>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex items-center gap-2 rounded-pill p-1 pr-2 transition hover:bg-paper">
        <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-lavender to-violet text-sm font-bold text-white">{name[0]?.toUpperCase()}</span>
        <span className="hidden max-w-[140px] truncate text-sm font-medium text-iris md:inline">{name}</span>
        <ChevronDown size={14} className={`text-ash transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.15 }}
            className="card absolute right-0 top-12 w-64 origin-top-right p-2">
            <div className="border-b border-mist px-3 pb-3 pt-2">
              <div className="truncate text-sm font-bold text-iris">{name}</div>
              <div className="truncate text-xs text-ash">{user?.email || (AUTH_ENABLED ? 'Not signed in' : 'Data saved in this browser')}</div>
            </div>
            <Link to="/" role="menuitem" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2.5 rounded-card px-3 py-2 text-sm text-plum hover:bg-paper"><LayoutGrid size={15} />Back to website</Link>
            {AUTH_ENABLED && user && (
              <button role="menuitem" onClick={async () => { await signOut(); nav('/login', { replace: true }) }} className="flex w-full items-center gap-2.5 rounded-card px-3 py-2 text-left text-sm text-bad hover:bg-[#fdf1f3]"><LogOut size={15} />Sign out</button>
            )}
            {AUTH_ENABLED && !user && (
              <Link to="/login" role="menuitem" className="flex items-center gap-2.5 rounded-card px-3 py-2 text-sm text-amethyst hover:bg-mistv"><LogIn size={15} />Log in</Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[30px] md:text-[36px]">{title}</h1>
        {sub && <p className="mt-2.5 max-w-2xl text-[15px] text-slate">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
