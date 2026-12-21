import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, Bookmark, ChevronDown, ExternalLink, Globe2, LineChart, Minus, Pencil, Plus, RefreshCw, Target, Trash2, TrendingUp, Trophy } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { STATIC, api, type SerpItem } from '../../lib/api'
import { estVolume, fmtVol } from '../../lib/kw'
import { usePlan } from '../../lib/plan'
import { BUCKETS, best, change, latest, summary, visibilityTrend } from '../../lib/rank'
import { store, useStore, type TrackedKeyword } from '../../lib/storage'
import { LimitNotice } from '../../components/PlanUI'
import { Empty, StatCard } from '../../components/ui'
import { PageHeader } from './AppLayout'

const COUNTRIES = [['us', 'United States'], ['gb', 'United Kingdom'], ['ca', 'Canada'], ['au', 'Australia'], ['in', 'India'], ['de', 'Germany'], ['fr', 'France'], ['es', 'Spain'], ['ae', 'UAE'], ['pk', 'Pakistan']]
const SPACING = 2100 // stay under the API's 30 requests/minute
const posColor = (p: number | null) => (p === null ? '#9491a1' : p <= 3 ? '#1f9d6b' : p <= 10 ? '#6a4ce2' : p <= 20 ? '#c98a0b' : '#9491a1')
const sourceLabel = (s?: string) => (s === 'google' ? 'Google (via Serper)' : s === 'duckduckgo' ? 'DuckDuckGo (approximate)' : '—')

function Change({ k }: { k: TrackedKeyword }) {
  const c = change(k)
  if (c === null) return <span className="text-xs text-ash">new</span>
  if (c === 0) return <span className="inline-flex items-center text-xs text-ash"><Minus size={12} />0</span>
  const up = c > 0
  return <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? 'text-good' : 'text-bad'}`}>{up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(c)}</span>
}

/** Small position line (1 at the top). */
function Spark({ k }: { k: TrackedKeyword }) {
  const h = k.history.slice(-20)
  if (h.length < 2) return <span className="text-xs text-ash">—</span>
  const W = 96, H = 28, max = Math.max(10, ...h.map((p) => p.pos ?? p.depth + 1))
  const x = (i: number) => 2 + (i * (W - 4)) / (h.length - 1)
  const y = (p: number | null, d: number) => 3 + (((p ?? d + 1) - 1) / (max - 1)) * (H - 6)
  return (
    <svg width={W} height={H} aria-label="Position history">
      <path d={h.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.pos, p.depth)}`).join(' ')} fill="none" stroke="#6a4ce2" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(h.length - 1)} cy={y(h[h.length - 1].pos, h[h.length - 1].depth)} r={3} fill="#6a4ce2" />
    </svg>
  )
}

function HistoryChart({ k }: { k: TrackedKeyword }) {
  const [hover, setHover] = useState<number | null>(null)
  const h = k.history
  if (h.length < 2) return <div className="grid h-40 place-items-center rounded-card bg-paper text-sm text-ash">Check this keyword again on another day to build its history.</div>
  const W = 560, H = 180, L = 34, R = 12, T = 12, B = 26
  const max = Math.max(10, ...h.map((p) => p.pos ?? p.depth + 1))
  const x = (i: number) => L + (i * (W - L - R)) / (h.length - 1)
  const y = (p: number) => T + ((p - 1) / (max - 1)) * (H - T - B)
  const ticks = [1, 3, 10, 20, 50, 100].filter((t) => t <= max)
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Position history for ${k.keyword}`} onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(h.length - 1, Math.round(((px - L) / (W - L - R)) * (h.length - 1))))) }}>
        <rect x={L} y={y(1)} width={W - L - R} height={y(Math.min(10, max)) - y(1)} fill="#6a4ce2" opacity={0.05} />
        <text x={W - R - 4} y={y(1) + 12} fontSize="10" fill="#6a4ce2" textAnchor="end">Page 1</text>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#ece9f3" /><text x={L - 6} y={y(t) + 4} fontSize="10" fill="#615e6e" textAnchor="end">#{t}</text></g>)}
        <path d={h.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.pos ?? p.depth + 1)}`).join(' ')} fill="none" stroke="#6a4ce2" strokeWidth={2} strokeLinejoin="round" />
        {h.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.pos ?? p.depth + 1)} r={hover === i ? 6 : 4} fill={p.pos === null ? '#fff' : '#6a4ce2'} stroke="#6a4ce2" strokeWidth={2} />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#b99aff" />}
        <text x={L} y={H - 6} fontSize="10" fill="#615e6e">{new Date(h[0].at).toLocaleDateString()}</text>
        <text x={W - R} y={H - 6} fontSize="10" fill="#615e6e" textAnchor="end">{new Date(h[h.length - 1].at).toLocaleDateString()}</text>
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 z-10 rounded-card bg-iris px-3 py-2 text-xs text-white shadow-xl" style={{ left: `${(x(hover) / W) * 100}%`, transform: 'translateX(-50%)' }}>
          <b>{h[hover].pos ? `#${h[hover].pos}` : `Not in top ${h[hover].depth}`}</b><div className="text-white/70">{new Date(h[hover].at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
        </div>
      )}
    </div>
  )
}

function VisibilityTrend({ keywords }: { keywords: TrackedKeyword[] }) {
  const pts = visibilityTrend(keywords)
  const [hover, setHover] = useState<number | null>(null)
  if (pts.length < 2) return <div className="grid h-[200px] place-items-center rounded-card bg-paper px-6 text-center text-sm text-ash">Your visibility trend appears after checks on two different days. Come back tomorrow and press “Check all”.</div>
  const W = 640, H = 200, L = 36, R = 12, T = 14, B = 26
  const max = Math.max(10, Math.ceil(Math.max(...pts.map((p) => p.visibility)) / 10) * 10)
  const x = (i: number) => L + (i * (W - L - R)) / (pts.length - 1)
  const y = (v: number) => H - B - (v / max) * (H - T - B)
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.visibility)}`).join(' ')
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Visibility trend" onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / (W - L - R)) * (pts.length - 1))))) }}>
        <defs><linearGradient id="vis-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6a4ce2" stopOpacity=".22" /><stop offset="1" stopColor="#6a4ce2" stopOpacity="0" /></linearGradient></defs>
        {[0, max / 2, max].map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#ece9f3" /><text x={L - 6} y={y(t) + 4} fontSize="10" fill="#615e6e" textAnchor="end">{t}%</text></g>)}
        <path d={`${line} L${x(pts.length - 1)},${H - B} L${x(0)},${H - B} Z`} fill="url(#vis-area)" />
        <motion.path d={line} fill="none" stroke="#6a4ce2" strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
        {hover !== null && <><line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#b99aff" /><circle cx={x(hover)} cy={y(pts[hover].visibility)} r={5} fill="#fff" stroke="#6a4ce2" strokeWidth={2} /></>}
        <text x={L} y={H - 6} fontSize="10" fill="#615e6e">{pts[0].day}</text>
        <text x={W - R} y={H - 6} fontSize="10" fill="#615e6e" textAnchor="end">{pts[pts.length - 1].day}</text>
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 z-10 rounded-card bg-iris px-3 py-2 text-xs text-white shadow-xl" style={{ left: `${(x(hover) / W) * 100}%`, transform: 'translateX(-50%)' }}>
          <b>{pts[hover].visibility}% visibility</b><div className="text-white/70">{pts[hover].day} · avg position {pts[hover].avg ? pts[hover].avg!.toFixed(1) : '—'}</div>
        </div>
      )}
    </div>
  )
}

function Distribution({ keywords }: { keywords: TrackedKeyword[] }) {
  const pos = keywords.filter((k) => k.history.length).map((k) => latest(k)!.pos)
  const rows = [...BUCKETS.map(([l, a, b]) => ({ l: `#${l}`, n: pos.filter((p) => p !== null && p >= a && p <= b).length })), { l: 'Not found', n: pos.filter((p) => p === null).length }]
  const max = Math.max(1, ...rows.map((r) => r.n))
  const shades = ['#3e0079', '#6a4ce2', '#8f78ec', '#b3a5f3', '#d4cbf8', '#e6e2e3']
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => (
        <div key={r.l} className="grid grid-cols-[74px_1fr_28px] items-center gap-2 text-xs" title={`${r.n} keywords at ${r.l}`}>
          <span className="text-slate">{r.l}</span>
          <div className="h-3 overflow-hidden rounded-pill bg-paper"><motion.div className="h-full rounded-pill" style={{ background: shades[i] }} initial={{ width: 0 }} animate={{ width: `${(r.n / max) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.05 }} /></div>
          <b className="text-right text-iris">{r.n}</b>
        </div>
      ))}
    </div>
  )
}

function Setup({ onDone }: { onDone?: () => void }) {
  const rank = useStore((s) => s.rank)
  const saved = useStore((s) => s.keywords)
  const [domain, setDomain] = useState(rank.domain)
  const [gl, setGl] = useState(rank.gl || 'us')
  const [list, setList] = useState('')
  const [err, setErr] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const d = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) return setErr('Enter your domain, e.g. mysite.com')
    store.setRankProject(d, gl)
    store.trackKeywords(list.split(/[\n,]/))
    setList(''); setErr(''); onDone?.()
  }
  return (
    <form onSubmit={submit} className="card-line space-y-4 p-6">
      <div className="grid gap-3 md:grid-cols-[1fr_200px]">
        <label className="block"><span className="mb-1.5 block text-sm font-medium text-plum">Your domain</span>
          <div className="relative"><Globe2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ash" /><input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="mysite.com" className="input !pl-9" /></div>
        </label>
        <label className="block"><span className="mb-1.5 block text-sm font-medium text-plum">Country</span>
          <select value={gl} onChange={(e) => setGl(e.target.value)} className="input">{COUNTRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
      </div>
      <label className="block"><span className="mb-1.5 flex items-center justify-between text-sm font-medium text-plum">Keywords to track <span className="text-xs font-normal text-ash">one per line or comma-separated</span></span>
        <textarea value={list} onChange={(e) => setList(e.target.value)} rows={5} placeholder={'best coffee grinder\nburr grinder vs blade\ncoffee grinder for espresso'} className="input font-mono text-sm" />
      </label>
      {saved.length > 0 && (
        <button type="button" onClick={() => setList((l) => [l.trim(), ...saved.map((k) => k.keyword)].filter(Boolean).join('\n'))} className="flex items-center gap-1.5 text-sm font-medium text-amethyst hover:underline">
          <Bookmark size={14} />Add my {saved.length} saved keywords
        </button>
      )}
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <button className="btn btn-primary"><Target size={16} />{rank.domain ? 'Save & add keywords' : 'Start tracking'}</button>
    </form>
  )
}

export default function RankTracker() {
  const rank = useStore((s) => s.rank)
  const savedKw = useStore((s) => s.keywords)
  const volOf = useMemo(() => new Map(savedKw.map((k) => [k.keyword, estVolume({ interest: k.interest, words: k.keyword.split(' ').length })])), [savedKw])
  const plan = usePlan()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const [limited, setLimited] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [tops, setTops] = useState<Record<string, SerpItem[]>>({})
  const [sort, setSort] = useState<'position' | 'change' | 'keyword'>('position')
  const stop = useRef(false)
  const s = useMemo(() => summary(rank.keywords), [rank.keywords])
  const lastSource = rank.keywords.map(latest).filter(Boolean).sort((a, b) => b!.at.localeCompare(a!.at))[0]?.source

  /** 'ok' | 'limit' (plan used up) | 'fatal' (source unavailable: stop the batch) | 'error' */
  const checkOne = async (keyword: string): Promise<'ok' | 'limit' | 'fatal' | 'error'> => {
    if (!plan.canUse('ranks')) { setLimited(true); return 'limit' }
    setBusy(keyword); setError('')
    try {
      const r = await api.rank(keyword, rank.domain, rank.gl)
      plan.consume('ranks')
      store.addRankPoint(keyword, { at: r.checkedAt, pos: r.position, url: r.url, source: r.source, depth: r.depth })
      setTops((t) => ({ ...t, [keyword]: r.top }))
      return 'ok'
    } catch (e: any) {
      if (e.code === 'limit') { setLimited(true); return 'limit' }
      setError(`“${keyword}”: ${e.message}`)
      return /SERPER|credits|unavailable|rate-limiting|Too many requests|Rankora server/i.test(e.message) ? 'fatal' : 'error'
    } finally { setBusy(null) }
  }
  const checkAll = async () => {
    stop.current = false
    const list = rank.keywords.map((k) => k.keyword)
    setProgress({ done: 0, total: list.length })
    for (let i = 0; i < list.length && !stop.current; i++) {
      const r = await checkOne(list[i])
      setProgress({ done: i + 1, total: list.length })
      if (r === 'limit' || r === 'fatal') break
      if (i < list.length - 1) await new Promise((r) => setTimeout(r, SPACING))
    }
    setProgress(null)
  }

  const rows = useMemo(() => {
    const val = (k: TrackedKeyword) => {
      if (sort === 'keyword') return k.keyword
      if (sort === 'change') return -(change(k) ?? -999)
      const p = latest(k); return p ? (p.pos ?? 1000 + p.depth) : 5000
    }
    return [...rank.keywords].sort((a, b) => { const x = val(a), y = val(b); return typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number) })
  }, [rank.keywords, sort])

  if (!rank.domain || (editing && !progress)) {
    return (
      <>
        <PageHeader title="Rank Tracker" sub="Track where your site appears in search results for the keywords you care about, and watch it change over time." />
        {!rank.domain && <div className="mb-5"><Empty icon={<Target />} title="Track your first keywords" sub="Add your domain and a few keywords. Rankora checks the search results and keeps a history of your positions." /></div>}
        <Setup onDone={() => setEditing(false)} />
        {editing && <button onClick={() => setEditing(false)} className="btn btn-quiet mt-3">Cancel</button>}
      </>
    )
  }

  return (
    <>
      <PageHeader title="Rank Tracker" sub={`Positions for ${rank.domain} in ${COUNTRIES.find((c) => c[0] === rank.gl)?.[1] ?? rank.gl}.`}
        actions={<>
          <button onClick={() => setEditing(true)} className="btn btn-ghost btn-sm"><Plus size={15} />Add keywords</button>
          <button onClick={() => setEditing(true)} className="btn btn-quiet btn-sm" aria-label="Edit domain"><Pencil size={14} /></button>
          {progress
            ? <button onClick={() => { stop.current = true }} className="btn btn-ghost btn-sm">Stop ({progress.done}/{progress.total})</button>
            : <button onClick={checkAll} disabled={STATIC || !rank.keywords.length || !!busy} className="btn btn-primary btn-sm"><RefreshCw size={15} />Check all</button>}
        </>} />

      {STATIC && <div className="mb-5 rounded-card border border-mist bg-white p-3.5 text-sm text-slate">Preview mode: rank checks search the web through the Rankora server, so they run on the deployed site, not in this preview.</div>}
      {progress && (
        <div className="mb-5 overflow-hidden rounded-card bg-white ring-1 ring-mist">
          <div className="flex items-center justify-between px-4 py-2.5 text-sm text-iris"><span>Checking {busy ?? '…'}</span><span className="text-ash">{progress.done} / {progress.total}</span></div>
          <motion.div className="h-1 bg-gradient-to-r from-lavender to-violet" animate={{ width: `${(progress.done / progress.total) * 100}%` }} />
        </div>
      )}
      {limited && <div className="mb-5"><LimitNotice feature="ranks" /></div>}
      {error && <div className="mb-5 rounded-card border border-[#f3c4cc] bg-[#fdf1f3] p-3.5 text-sm text-bad">{error}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<TrendingUp size={16} />} label="Visibility" value={s.checked ? `${s.visibility}%` : '—'} hint="Share of clicks vs ranking #1 for all" />
        <StatCard icon={<Target size={16} />} label="Avg. position" value={s.avg !== null ? String(s.avg) : '—'} hint={`${s.top100} of ${rank.keywords.length} keywords found`} />
        <StatCard icon={<Trophy size={16} />} label="Top 3 / Top 10" value={s.checked ? `${s.top3} / ${s.top10}` : '—'} hint="Keywords on page 1" />
        <StatCard icon={<LineChart size={16} />} label="Movement" value={s.checked ? `↑${s.up} ↓${s.down}` : '—'} hint="Since the previous check" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card-line p-5"><h3 className="text-[19px]">Visibility trend</h3><p className="mb-3 mt-1 text-xs text-ash">Estimated share of clicks your tracked keywords earn, by day.</p><VisibilityTrend keywords={rank.keywords} /></div>
        <div className="card-line p-5"><h3 className="text-[19px]">Position distribution</h3><p className="mb-4 mt-1 text-xs text-ash">Latest position of each checked keyword.</p><Distribution keywords={rank.keywords} /></div>
      </div>

      <div className="card-line mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-mist px-5 py-3.5">
          <h3 className="text-[19px]">Tracked keywords <span className="text-sm text-ash">({rank.keywords.length})</span></h3>
          <label className="ml-auto flex items-center gap-2 text-xs text-slate">Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-card border border-mist bg-white px-2 py-1 text-xs text-plum">
              <option value="position">Best position</option><option value="change">Biggest gain</option><option value="keyword">A–Z</option>
            </select>
          </label>
          <span className="text-xs text-ash">Source: {sourceLabel(lastSource)}</span>
        </div>
        {rank.keywords.length === 0 ? <p className="px-5 py-10 text-center text-sm text-ash">No keywords yet. <button onClick={() => setEditing(true)} className="text-amethyst">Add some →</button></p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead><tr className="border-b border-mist text-left text-[11px] uppercase tracking-wide text-slate">
                <th className="px-5 py-3 font-medium">Keyword</th><th className="px-3 py-3 font-medium">Position</th><th className="px-3 py-3 font-medium">Change</th><th className="px-3 py-3 font-medium">Best</th>
                <th className="px-3 py-3 font-medium">History</th><th className="px-3 py-3 font-medium">Ranking URL</th><th className="px-3 py-3 font-medium">Checked</th><th className="px-5 py-3" />
              </tr></thead>
              <tbody>
                {rows.map((k) => {
                  const p = latest(k), b = best(k), isOpen = open === k.keyword
                  return (
                    <FragmentRow key={k.keyword}>
                      <tr className={`border-b border-mist ${isOpen ? 'bg-mistv/40' : 'hover:bg-paper'}`}>
                        <td className="px-5 py-3">
                          <button onClick={() => setOpen(isOpen ? null : k.keyword)} className="flex items-center gap-2 text-left font-medium text-iris hover:text-amethyst" aria-expanded={isOpen}>
                            <ChevronDown size={14} className={`shrink-0 text-ash transition ${isOpen ? 'rotate-180' : ''}`} />{k.keyword}
                          </button>
                          {volOf.has(k.keyword) && <div className="ml-6 text-[11px] text-ash">~{fmtVol(volOf.get(k.keyword)!)} est. searches/mo</div>}
                        </td>
                        <td className="px-3 py-3">
                          {busy === k.keyword ? <span className="inline-block size-4 animate-spin rounded-full border-2 border-mistv border-t-violet" />
                            : p ? (p.pos ? <span className="font-display text-[22px]" style={{ color: posColor(p.pos) }}>#{p.pos}</span> : <span className="text-xs text-ash">Not in top {p.depth}</span>)
                              : <span className="text-xs text-ash">Not checked</span>}
                        </td>
                        <td className="px-3 py-3">{p ? <Change k={k} /> : null}</td>
                        <td className="px-3 py-3 text-slate">{b ? `#${b}` : '—'}</td>
                        <td className="px-3 py-3"><Spark k={k} /></td>
                        <td className="max-w-[220px] px-3 py-3">{p?.url ? <a href={p.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate text-xs text-amethyst hover:underline"><span className="truncate">{new URL(p.url).pathname || '/'}</span><ExternalLink size={11} className="shrink-0" /></a> : <span className="text-xs text-ash">—</span>}</td>
                        <td className="px-3 py-3 text-xs text-ash">{p ? new Date(p.at).toLocaleDateString() : '—'}</td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => checkOne(k.keyword)} disabled={STATIC || !!busy || !!progress} title="Check now" aria-label={`Check ${k.keyword} now`} className="grid size-8 place-items-center rounded-card text-slate hover:bg-mistv hover:text-amethyst disabled:opacity-40"><RefreshCw size={14} /></button>
                            <button onClick={() => store.untrackKeyword(k.keyword)} title="Stop tracking" aria-label={`Stop tracking ${k.keyword}`} className="grid size-8 place-items-center rounded-card text-slate hover:bg-[#fdf1f3] hover:text-bad"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                      <AnimatePresence>
                        {isOpen && (
                          <tr className="border-b border-mist bg-mistv/20">
                            <td colSpan={8} className="px-5 py-0">
                              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                                <div className="grid gap-5 py-5 lg:grid-cols-[1.3fr_1fr]">
                                  <div><div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate">Position history</div><HistoryChart k={k} /></div>
                                  <div>
                                    <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate">Top results {tops[k.keyword] ? '' : '(check now to load)'}</div>
                                    <ol className="space-y-1">
                                      {(tops[k.keyword] ?? []).map((t) => (
                                        <li key={t.position + t.url} className={`flex items-center gap-2 rounded-card px-2 py-1.5 text-xs ${t.host.endsWith(rank.domain) ? 'bg-white font-semibold text-amethyst ring-1 ring-lavender' : 'text-charcoal'}`}>
                                          <span className="w-6 text-right text-ash">{t.position}</span><span className="truncate">{t.title || t.host}</span><span className="ml-auto shrink-0 text-ash">{t.host}</span>
                                        </li>
                                      ))}
                                    </ol>
                                  </div>
                                </div>
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </FragmentRow>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-mist px-5 py-2.5 text-xs text-ash">
          Positions come from {sourceLabel(lastSource)}. Results vary by location and personalization, so treat them as a guide. Each check uses 1 of your daily rank checks ({plan.left('ranks')} left today).
        </div>
      </div>
    </>
  )
}

function FragmentRow({ children }: { children: React.ReactNode }) { return <>{children}</> }
