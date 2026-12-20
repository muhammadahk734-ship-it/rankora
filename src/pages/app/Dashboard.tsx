import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowRight, ArrowUp, Check, Globe2, GripVertical, LayoutGrid, Plus, RotateCcw, Settings2, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../lib/storage'
import { displayName, useAuth } from '../../lib/auth'
import { TrialBanner, WelcomeTrial } from '../../components/PlanUI'
import { DEFAULT_LAYOUT, WIDGETS, type DashData, type WidgetId, type WidgetSize } from '../../components/DashboardWidgets'

type Layout = { id: WidgetId; size: WidgetSize }[]
const RANGES = [['7d', 7, 'this week'], ['30d', 30, 'this month'], ['90d', 90, 'in 90 days'], ['All', 0, 'all time']] as const
const DAY = 86_400_000
const span: Record<WidgetSize, string> = { 1: 'xl:col-span-1', 2: 'xl:col-span-2', 3: 'xl:col-span-3' }

function useLayout(uid: string) {
  const key = `rankora:dash:${uid}`
  const read = (): Layout => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null')
      if (Array.isArray(v)) return v.filter((w) => w.id in WIDGETS)
    } catch { /* ignore */ }
    return DEFAULT_LAYOUT
  }
  const [layout, setLayout] = useState<Layout>(read)
  useEffect(() => setLayout(read()), [uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (l: Layout) => { setLayout(l); try { localStorage.setItem(key, JSON.stringify(l)) } catch { /* ignore */ } }
  return { layout, save, reset: () => { localStorage.removeItem(key); setLayout(DEFAULT_LAYOUT) } }
}

export default function Dashboard() {
  const allAudits = useStore((s) => s.audits)
  const keywords = useStore((s) => s.keywords)
  const drafts = useStore((s) => s.drafts)
  const tasks = useStore((s) => s.tasks)
  const rank = useStore((s) => s.rank)
  const nav = useNavigate()
  const { user } = useAuth()
  const first = user ? displayName(user).split(' ')[0] : ''
  const [url, setUrl] = useState('')
  const [range, setRange] = useState<(typeof RANGES)[number][0]>(() => (localStorage.getItem('rankora:dash:range') as any) || '30d')
  const [editing, setEditing] = useState(false)
  const [drag, setDrag] = useState<WidgetId | null>(null)
  const [over, setOver] = useState<WidgetId | null>(null)
  const { layout, save, reset } = useLayout(user?.id ?? 'anon')

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const go = (e: FormEvent) => { e.preventDefault(); if (url.trim()) nav(`/app/audit?url=${encodeURIComponent(url.trim())}`) }

  const data = useMemo<DashData>(() => {
    const r = RANGES.find((x) => x[0] === range)!
    const days = r[1]
    const now = Date.now()
    const since = days ? now - days * DAY : 0
    const t = (a: { at: string }) => new Date(a.at).getTime()
    return {
      audits: allAudits.filter((a) => t(a) >= since),
      prevAudits: days ? allAudits.filter((a) => t(a) >= since - days * DAY && t(a) < since) : [],
      allAudits, keywords, drafts, tasks, rank, since, rangeLabel: r[2],
    }
  }, [allAudits, keywords, drafts, tasks, rank, range])

  const pickRange = (r: typeof range) => { setRange(r); localStorage.setItem('rankora:dash:range', r) }
  const move = (id: WidgetId, dir: -1 | 1) => {
    const i = layout.findIndex((w) => w.id === id), j = i + dir
    if (j < 0 || j >= layout.length) return
    const l = [...layout];[l[i], l[j]] = [l[j], l[i]]; save(l)
  }
  const dropOn = (target: WidgetId) => {
    if (!drag || drag === target) return
    const l = layout.filter((w) => w.id !== drag)
    const idx = l.findIndex((w) => w.id === target)
    l.splice(idx, 0, layout.find((w) => w.id === drag)!)
    save(l)
  }
  const hidden = (Object.keys(WIDGETS) as WidgetId[]).filter((id) => !layout.some((w) => w.id === id))

  return (
    <>
      <WelcomeTrial />
      <TrialBanner />
      <div className="wash relative mb-6 overflow-hidden rounded-large p-6 ring-1 ring-mist md:p-9">
        <div className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-lavender/40 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <span className="pill bg-white text-amethyst shadow-[var(--shadow-soft)]"><Sparkles size={13} />Your SEO workspace</span>
            <h1 className="mt-4 text-[32px] md:text-[42px]">{greet}{first ? `, ${first}` : ''}. Let's grow your traffic.</h1>
            <p className="mt-3 max-w-lg text-[15px] text-slate">Audit a page, research keywords or optimize a draft — everything you save shows up here.</p>
          </div>
          <form onSubmit={go} className="flex w-full gap-2 rounded-card bg-white p-2 shadow-[var(--shadow-float)] ring-1 ring-mist lg:w-[420px]">
            <label className="flex flex-1 items-center gap-2 px-2"><Globe2 size={17} className="text-ash" /><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Quick audit a URL" className="w-full bg-transparent py-2 text-sm text-iris outline-none placeholder:text-ash" /></label>
            <button className="btn btn-primary btn-sm">Audit <ArrowRight size={14} /></button>
          </form>
        </div>
      </div>

      {/* Toolbar: date range + customize */}
      <div className="sticky top-16 z-20 -mx-1 mb-5 flex flex-wrap items-center gap-3 bg-paper/85 px-1 py-2 backdrop-blur">
        <div className="inline-flex rounded-pill bg-white p-1 ring-1 ring-mist" role="group" aria-label="Date range">
          {RANGES.map(([r]) => (
            <button key={r} onClick={() => pickRange(r)} aria-pressed={range === r} className={`relative rounded-pill px-3.5 py-1.5 text-sm font-medium ${range === r ? 'text-white' : 'text-plum hover:bg-paper'}`}>
              {range === r && <motion.span layoutId="dash-range" className="absolute inset-0 rounded-pill bg-iris" />}
              <span className="relative">{r}</span>
            </button>
          ))}
        </div>
        <span className="hidden text-xs text-ash md:inline">Showing {data.rangeLabel}</span>
        <div className="ml-auto flex items-center gap-2">
          {editing && <button onClick={reset} className="btn btn-quiet btn-sm"><RotateCcw size={14} />Reset</button>}
          <button onClick={() => setEditing((e) => !e)} className={`btn btn-sm ${editing ? 'btn-primary' : 'btn-ghost'}`}>
            {editing ? <><Check size={15} />Done</> : <><Settings2 size={15} />Customize</>}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {editing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mb-5 rounded-card border border-dashed border-lavender bg-white p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate"><LayoutGrid size={16} className="text-amethyst" />Drag widgets (or use the arrows) to reorder, change their width, or remove them. Your layout is saved to your account on this browser.</div>
              {hidden.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {hidden.map((id) => {
                    const W = WIDGETS[id]
                    return (
                      <button key={id} onClick={() => save([...layout, { id, size: W.sizes[0] }])} title={W.desc}
                        className="flex items-center gap-1.5 rounded-pill border border-mist bg-paper px-3 py-1.5 text-sm text-plum transition hover:border-lavender hover:bg-mistv">
                        <Plus size={14} className="text-amethyst" />{W.title}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-5 xl:grid-flow-row-dense xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {layout.map((w, i) => {
            const W = WIDGETS[w.id]
            const bare = w.id === 'stats'
            return (
              <motion.section key={w.id} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: drag === w.id ? 0.5 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                transition={{ layout: { type: 'spring', stiffness: 300, damping: 30 } }}
                draggable={editing} onDragStart={() => setDrag(w.id)} onDragEnd={() => { setDrag(null); setOver(null) }}
                onDragOver={(e) => { if (editing) { e.preventDefault(); setOver(w.id) } }} onDragLeave={() => setOver((o) => (o === w.id ? null : o))} onDrop={() => { dropOn(w.id); setOver(null) }}
                className={`${span[w.size]} min-w-0 ${bare && !editing ? '' : 'card-line p-5'} ${editing ? 'cursor-grab ring-2 ring-offset-2 ring-offset-paper ' + (over === w.id && drag !== w.id ? 'ring-amethyst' : 'ring-lavender/50') : ''}`}
                aria-label={W.title}>
                {(editing || !bare) && (
                  <div className="mb-4 flex items-center gap-2">
                    {editing && <GripVertical size={16} className="text-ash" aria-hidden />}
                    <h3 className="flex-1 truncate text-[19px]">{W.title}</h3>
                    {editing && (
                      <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
                        {W.sizes.length > 1 && (
                          <div className="mr-1 flex rounded-pill bg-paper p-0.5" role="group" aria-label="Width">
                            {W.sizes.map((s) => (
                              <button key={s} onClick={() => save(layout.map((x) => (x.id === w.id ? { ...x, size: s } : x)))} aria-pressed={w.size === s}
                                className={`rounded-pill px-2 py-0.5 text-xs font-medium ${w.size === s ? 'bg-iris text-white' : 'text-slate'}`}>{['S', 'M', 'L'][s - 1]}</button>
                            ))}
                          </div>
                        )}
                        <button onClick={() => move(w.id, -1)} disabled={i === 0} aria-label="Move up" className="grid size-7 place-items-center rounded-card text-slate hover:bg-paper disabled:opacity-30"><ArrowUp size={14} /></button>
                        <button onClick={() => move(w.id, 1)} disabled={i === layout.length - 1} aria-label="Move down" className="grid size-7 place-items-center rounded-card text-slate hover:bg-paper disabled:opacity-30"><ArrowDown size={14} /></button>
                        <button onClick={() => save(layout.filter((x) => x.id !== w.id))} aria-label={`Remove ${W.title}`} className="grid size-7 place-items-center rounded-card text-slate hover:bg-[#fdf1f3] hover:text-bad"><X size={14} /></button>
                      </div>
                    )}
                  </div>
                )}
                <div className={editing ? 'pointer-events-none select-none' : ''}>{W.render(data)}</div>
              </motion.section>
            )
          })}
        </AnimatePresence>
      </div>
      {layout.length === 0 && (
        <div className="card-line grid place-items-center p-12 text-center text-sm text-slate">
          Your dashboard is empty. <button onClick={() => setEditing(true)} className="mt-2 font-medium text-amethyst">Add widgets</button>
        </div>
      )}
    </>
  )
}
