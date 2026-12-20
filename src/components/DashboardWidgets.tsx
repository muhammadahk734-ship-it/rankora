import { motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, Bookmark, CheckSquare, FileText, Gauge, ListChecks, Minus, Plus, Search, Sparkles, Target, Trash2, TrendingUp, Wrench } from 'lucide-react'
import { change, latest, summary } from '../lib/rank'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { AuditRecord, DraftRecord, RankProject, SavedKeyword, TaskRecord } from '../lib/storage'
import { store } from '../lib/storage'
import { estVolume, fmtVol, INTENT_ORDER } from '../lib/kw'
import { UsageBar } from './PlanUI'
import { difficultyColor, difficultyLabel, scoreColor, StatCard } from './ui'

export interface DashData {
  audits: AuditRecord[]        // within the selected range
  prevAudits: AuditRecord[]    // the range before it, for change arrows
  allAudits: AuditRecord[]
  keywords: SavedKeyword[]
  drafts: DraftRecord[]
  tasks: TaskRecord[]
  rank: RankProject
  rangeLabel: string
  since: number
}

export type WidgetId = 'rankings' | 'stats' | 'trend' | 'tools' | 'health' | 'fixes' | 'audits' | 'keywords' | 'kwmix' | 'tasks' | 'usage'
export type WidgetSize = 1 | 2 | 3

export const WIDGETS: Record<WidgetId, { title: string; desc: string; icon: typeof Gauge; sizes: WidgetSize[]; render: (d: DashData) => ReactNode }> = {
  rankings: { title: 'Rankings', desc: 'Visibility, page-1 keywords and the biggest movers from Rank Tracker.', icon: Target, sizes: [1, 2], render: (d) => <Rankings d={d} /> },
  stats: { title: 'Key metrics', desc: 'Audits, average score, keywords and drafts with change vs the previous period.', icon: TrendingUp, sizes: [3], render: (d) => <Stats d={d} /> },
  trend: { title: 'Score trend', desc: 'Audit scores over time for the selected range.', icon: TrendingUp, sizes: [2, 3], render: (d) => <Trend d={d} /> },
  tools: { title: 'Quick tools', desc: 'Shortcuts to every tool.', icon: Sparkles, sizes: [1, 2], render: () => <Tools /> },
  health: { title: 'Site health', desc: 'Category scores from your latest audit.', icon: Gauge, sizes: [1, 2], render: (d) => <Health d={d} /> },
  fixes: { title: 'Top issues to fix', desc: 'Failing checks from your latest audit — add them to your to-do list.', icon: Wrench, sizes: [1, 2], render: (d) => <Fixes d={d} /> },
  audits: { title: 'Recent audits', desc: 'Your latest audits in the selected range.', icon: Gauge, sizes: [1, 2, 3], render: (d) => <Audits d={d} /> },
  keywords: { title: 'Saved keywords', desc: 'Bookmarked keywords with volume and difficulty.', icon: Bookmark, sizes: [1, 2, 3], render: (d) => <Keywords d={d} /> },
  kwmix: { title: 'Keyword mix', desc: 'Difficulty and intent of your saved keywords.', icon: Search, sizes: [1, 2], render: (d) => <KwMix d={d} /> },
  tasks: { title: 'SEO to-do list', desc: 'Track the fixes and content you plan to do.', icon: ListChecks, sizes: [1, 2], render: (d) => <Tasks d={d} /> },
  usage: { title: 'Plan usage', desc: 'Today’s usage of your plan.', icon: CheckSquare, sizes: [1], render: () => <Usage /> },
}

export const DEFAULT_LAYOUT: { id: WidgetId; size: WidgetSize }[] = [
  { id: 'stats', size: 3 }, { id: 'trend', size: 2 }, { id: 'rankings', size: 1 }, { id: 'health', size: 1 },
  { id: 'fixes', size: 1 }, { id: 'tasks', size: 1 }, { id: 'kwmix', size: 1 },
  { id: 'audits', size: 2 }, { id: 'tools', size: 1 }, { id: 'keywords', size: 3 },
]

const EmptyNote = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-ash">{children}</p>

/* ---------------- Widgets ---------------- */

function Delta({ now, prev, suffix = '' }: { now: number; prev: number | null; suffix?: string }) {
  if (prev === null) return <span className="text-ash">No earlier data</span>
  const d = Math.round(now - prev)
  const I = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus
  return <span className={`inline-flex items-center gap-0.5 font-medium ${d > 0 ? 'text-good' : d < 0 ? 'text-bad' : 'text-ash'}`}><I size={13} />{d > 0 ? '+' : ''}{d}{suffix} vs previous</span>
}

function Stats({ d }: { d: DashData }) {
  const avg = (a: AuditRecord[]) => (a.length ? Math.round(a.reduce((s, x) => s + x.score, 0) / a.length) : 0)
  const kwIn = d.keywords.filter((k) => new Date(k.savedAt).getTime() >= d.since).length
  const draftsIn = d.drafts.filter((k) => new Date(k.at).getTime() >= d.since).length
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard icon={<Gauge size={16} />} label="Audits run" value={d.audits.length} hint={<Delta now={d.audits.length} prev={d.prevAudits.length} />} />
      <StatCard icon={<TrendingUp size={16} />} label="Average score" value={d.audits.length ? avg(d.audits) : '—'} hint={d.audits.length ? <Delta now={avg(d.audits)} prev={d.prevAudits.length ? avg(d.prevAudits) : null} /> : 'Run an audit'} />
      <StatCard icon={<Bookmark size={16} />} label="Saved keywords" value={d.keywords.length} hint={`+${kwIn} ${d.rangeLabel}`} />
      <StatCard icon={<FileText size={16} />} label="Drafts" value={d.drafts.length} hint={`+${draftsIn} ${d.rangeLabel}`} />
    </div>
  )
}

function Trend({ d }: { d: DashData }) {
  const pts = [...d.audits].reverse().map((a) => ({ score: a.score, label: a.host, at: a.at }))
  const [hover, setHover] = useState<number | null>(null)
  const W = 640, H = 220, P = 30
  if (pts.length < 2) return <div className="grid h-[220px] place-items-center rounded-card bg-paper text-sm text-ash">Run at least two audits {d.rangeLabel} to see a trend.</div>
  const xs = (i: number) => P + (i * (W - P * 2)) / (pts.length - 1)
  const ys = (s: number) => H - P - (s / 100) * (H - P * 2)
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${xs(i)},${ys(p.score)}`).join(' ')
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[220px] w-full" role="img" aria-label="Audit score trend" onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((x - P) / (W - P * 2)) * (pts.length - 1))))) }}>
        <defs>
          <linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d43ff" stopOpacity=".2" /><stop offset="1" stopColor="#7d43ff" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 50, 80, 100].map((g) => <g key={g}><line x1={P} x2={W - P} y1={ys(g)} y2={ys(g)} stroke="#ece9f3" strokeDasharray={g === 80 ? '4 4' : undefined} /><text x={4} y={ys(g) + 4} fontSize="10" fill="#9491a1">{g}</text></g>)}
        <text x={W - P} y={ys(80) - 5} fontSize="10" fill="#1f9d6b" textAnchor="end">Good (80+)</text>
        <motion.path d={`${line} L${xs(pts.length - 1)},${H - P} L${xs(0)},${H - P} Z`} fill="url(#dash-area)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
        <motion.path d={line} fill="none" stroke="#6a4ce2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
        {hover !== null && <line x1={xs(hover)} x2={xs(hover)} y1={P} y2={H - P} stroke="#b99aff" />}
        {pts.map((p, i) => <circle key={i} cx={xs(i)} cy={ys(p.score)} r={hover === i ? 6 : 4} fill="#fff" stroke="#3e0079" strokeWidth="2" />)}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute z-10 rounded-card bg-iris px-3 py-2 text-xs text-white shadow-xl" style={{ left: `${(xs(hover) / W) * 100}%`, top: 0, transform: 'translateX(-50%)' }}>
          <b>{pts[hover].label}</b> · score {pts[hover].score}<div className="text-white/70">{new Date(pts[hover].at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
        </div>
      )}
    </div>
  )
}

function Tools() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {([[Gauge, 'Site Audit', '/app/audit'], [Search, 'Keywords', '/app/keywords'], [FileText, 'Content', '/app/content'], [Sparkles, 'SERP Preview', '/app/serp']] as const).map(([I, l, to]) => (
        <Link key={l} to={to} className="group rounded-card border border-mist p-4 transition hover:border-lavender hover:shadow-[var(--shadow-violet)]">
          <span className="grid size-9 place-items-center rounded-card bg-mistv text-amethyst transition group-hover:bg-iris group-hover:text-white"><I size={17} /></span>
          <div className="mt-3 text-sm font-medium text-iris">{l}</div>
        </Link>
      ))}
    </div>
  )
}

function Health({ d }: { d: DashData }) {
  const a = d.allAudits[0]
  if (!a) return <EmptyNote>No audits yet. <Link to="/app/audit" className="text-amethyst">Run one →</Link></EmptyNote>
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between text-sm"><Link to={`/app/audit?id=${a.id}`} className="truncate font-medium text-iris hover:text-amethyst">{a.host}</Link><b className="font-display text-[22px]" style={{ color: scoreColor(a.score) }}>{a.score}</b></div>
      <div className="space-y-2.5">
        {Object.entries(a.result.categoryScores).map(([c, s], i) => (
          <div key={c} className="grid grid-cols-[84px_1fr_32px] items-center gap-2 text-xs">
            <span className="text-slate">{c}</span>
            <div className="h-2 overflow-hidden rounded-pill bg-mistv"><motion.div className="h-full rounded-pill" style={{ background: scoreColor(s) }} initial={{ width: 0 }} animate={{ width: `${s}%` }} transition={{ duration: 0.8, delay: i * 0.05 }} /></div>
            <b className="text-right text-iris">{s}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

function Fixes({ d }: { d: DashData }) {
  const a = d.allAudits[0]
  if (!a) return <EmptyNote>Run an audit to see what to fix.</EmptyNote>
  const issues = a.result.checks.filter((c) => c.severity === 'fail' || c.severity === 'warn').sort((x, y) => (x.severity === y.severity ? y.weight - x.weight : x.severity === 'fail' ? -1 : 1)).slice(0, 6)
  if (!issues.length) return <EmptyNote>Nothing to fix on {a.host}. 🎉</EmptyNote>
  const open = new Set(d.tasks.filter((t) => !t.done).map((t) => t.text))
  return (
    <ul className="space-y-2">
      {issues.map((c) => {
        const text = `${c.title} (${a.host})`
        const added = open.has(text)
        return (
          <li key={c.id} className="flex items-start gap-2.5 rounded-card bg-paper p-2.5">
            <span className={`mt-1 size-2 shrink-0 rounded-full ${c.severity === 'fail' ? 'bg-bad' : 'bg-warnc'}`} aria-label={c.severity === 'fail' ? 'Error' : 'Warning'} />
            <div className="min-w-0 flex-1"><div className="text-sm font-medium text-iris">{c.title}</div><div className="line-clamp-2 text-xs text-slate">{c.advice}</div></div>
            <button onClick={() => store.addTask(text, 'audit')} disabled={added} title="Add to to-do list" className={`shrink-0 rounded-card px-2 py-1 text-xs font-medium ${added ? 'text-good' : 'text-amethyst hover:bg-mistv'}`}>{added ? 'Added' : '+ To-do'}</button>
          </li>
        )
      })}
    </ul>
  )
}

function Audits({ d }: { d: DashData }) {
  if (!d.audits.length) return <EmptyNote>No audits {d.rangeLabel}. <Link to="/app/audit" className="text-amethyst">Run one →</Link></EmptyNote>
  return (
    <table className="w-full text-sm">
      <tbody>
        {d.audits.slice(0, 6).map((a, i) => (
          <tr key={a.id} className={`border-b border-mist last:border-0 ${i % 2 ? 'bg-paper' : ''}`}>
            <td className="px-2 py-2.5"><Link to={`/app/audit?id=${a.id}`} className="font-medium text-iris hover:text-amethyst">{a.host}</Link><div className="text-xs text-ash">{new Date(a.at).toLocaleDateString()}</div></td>
            <td className="px-2 py-2.5 text-xs text-slate">{a.result.checks.filter((c) => c.severity === 'fail').length} errors · {a.result.checks.filter((c) => c.severity === 'warn').length} warnings</td>
            <td className="px-2 py-2.5 text-right"><span className="pill text-white" style={{ background: scoreColor(a.score) }}>{a.score}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Keywords({ d }: { d: DashData }) {
  if (!d.keywords.length) return <EmptyNote>Bookmark keywords in <Link to="/app/keywords" className="text-amethyst">Keyword Research →</Link></EmptyNote>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead><tr className="text-left text-[11px] uppercase tracking-wide text-ash"><th className="px-2 pb-2 font-medium">Keyword</th><th className="px-2 pb-2 font-medium">Intent</th><th className="px-2 pb-2 font-medium">Volume</th><th className="px-2 pb-2 text-right font-medium">KD</th></tr></thead>
        <tbody>
          {d.keywords.slice(0, 8).map((k, i) => (
            <tr key={k.keyword} className={`border-t border-mist ${i % 2 ? 'bg-paper' : ''}`}>
              <td className="px-2 py-2.5 font-medium text-iris">{k.keyword}</td>
              <td className="px-2 py-2.5 text-xs text-slate">{k.intent}</td>
              <td className="px-2 py-2.5 text-slate">~{fmtVol(estVolume({ interest: k.interest, words: k.keyword.split(' ').length }))}</td>
              <td className="px-2 py-2.5 text-right"><span className="inline-flex items-center gap-1.5 text-slate"><span className="size-2 rounded-full" style={{ background: difficultyColor(k.difficulty) }} />{k.difficulty}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function KwMix({ d }: { d: DashData }) {
  if (!d.keywords.length) return <EmptyNote>Save keywords to see their mix.</EmptyNote>
  const levels = (['Easy', 'Possible', 'Hard', 'Very hard'] as const).map((l, i) => ({ l, c: difficultyColor([0, 30, 55, 75][i]), n: d.keywords.filter((k) => difficultyLabel(k.difficulty) === l).length }))
  const total = d.keywords.length
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-slate">Difficulty</div>
      <div className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-pill">
        {levels.filter((x) => x.n).map((x) => <motion.div key={x.l} title={`${x.l}: ${x.n}`} style={{ background: x.c }} initial={{ flexGrow: 0 }} animate={{ flexGrow: x.n }} className="h-full basis-0" />)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate">{levels.map((x) => <span key={x.l} className="flex items-center gap-1"><span className="size-2 rounded-sm" style={{ background: x.c }} />{x.l} <b className="text-iris">{x.n}</b></span>)}</div>
      <div className="mt-5 text-xs font-medium uppercase tracking-wide text-slate">Intent</div>
      <div className="mt-2 space-y-2">
        {INTENT_ORDER.map((it) => { const n = d.keywords.filter((k) => k.intent === it).length; return (
          <div key={it} className="grid grid-cols-[96px_1fr_24px] items-center gap-2 text-xs">
            <span className="text-slate">{it}</span>
            <div className="h-2 overflow-hidden rounded-pill bg-mistv"><motion.div className="h-full rounded-pill bg-[#6a4ce2]" initial={{ width: 0 }} animate={{ width: `${(n / total) * 100}%` }} /></div>
            <b className="text-right text-iris">{n}</b>
          </div>
        ) })}
      </div>
    </div>
  )
}

function Tasks({ d }: { d: DashData }) {
  const [text, setText] = useState('')
  const add = (e: FormEvent) => { e.preventDefault(); store.addTask(text, 'manual'); setText('') }
  const open = d.tasks.filter((t) => !t.done).length
  return (
    <div>
      <form onSubmit={add} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task, e.g. write FAQ page" aria-label="New task" className="input !py-2 text-sm" />
        <button className="btn btn-primary btn-sm !px-3" aria-label="Add task"><Plus size={15} /></button>
      </form>
      <div className="mt-2 text-xs text-ash">{open} open · {d.tasks.length - open} done</div>
      <ul className="mt-2 max-h-[260px] space-y-1 overflow-auto">
        {d.tasks.map((t) => (
          <motion.li layout key={t.id} className="group flex items-center gap-2.5 rounded-card px-2 py-1.5 hover:bg-paper">
            <input type="checkbox" checked={t.done} onChange={() => store.toggleTask(t.id)} className="size-4 accent-[#3e0079]" aria-label={`Mark "${t.text}" done`} />
            <span className={`flex-1 text-sm ${t.done ? 'text-ash line-through' : 'text-iris'}`}>{t.text}</span>
            <button onClick={() => store.removeTask(t.id)} aria-label="Delete task" className="text-smoke opacity-0 transition hover:text-bad group-hover:opacity-100"><Trash2 size={14} /></button>
          </motion.li>
        ))}
        {!d.tasks.length && <li className="py-6 text-center text-sm text-ash">No tasks yet. Add one, or use “+ To-do” on issues.</li>}
      </ul>
    </div>
  )
}

function Usage() {
  return <div className="space-y-4"><UsageBar feature="audits" /><UsageBar feature="keywords" /><UsageBar feature="ranks" /><UsageBar feature="pagespeed" /><Link to="/app/billing" className="block text-sm font-medium text-amethyst">Plan & usage →</Link></div>
}

function Rankings({ d }: { d: DashData }) {
  const ks = d.rank.keywords
  if (!d.rank.domain || !ks.some((k) => k.history.length)) return <EmptyNote>Track your positions in <Link to="/app/rank" className="text-amethyst">Rank Tracker →</Link></EmptyNote>
  const s = summary(ks)
  const movers = ks.filter((k) => (change(k) ?? 0) !== 0).sort((a, b) => Math.abs(change(b)!) - Math.abs(change(a)!)).slice(0, 4)
  return (
    <div>
      <div className="text-xs text-ash">{d.rank.domain}</div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        {([['Visibility', `${s.visibility}%`], ['Top 10', s.top10], ['Avg. pos', s.avg ?? '—']] as const).map(([l, v]) => (
          <div key={l} className="rounded-card bg-paper px-2 py-3"><div className="font-display text-[22px] text-iris">{v}</div><div className="text-[11px] text-slate">{l}</div></div>
        ))}
      </div>
      <div className="mt-4 text-xs font-medium uppercase tracking-wide text-slate">Biggest moves</div>
      <ul className="mt-2 space-y-1.5">
        {movers.map((k) => { const c = change(k)!; return (
          <li key={k.keyword} className="flex items-center gap-2 text-sm">
            <span className="flex-1 truncate text-iris">{k.keyword}</span>
            <span className="text-xs text-slate">{latest(k)?.pos ? `#${latest(k)!.pos}` : '—'}</span>
            <span className={`inline-flex w-10 items-center justify-end text-xs font-semibold ${c > 0 ? 'text-good' : 'text-bad'}`}>{c > 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(c)}</span>
          </li>
        ) })}
        {!movers.length && <li className="text-sm text-ash">No changes since the last check.</li>}
      </ul>
    </div>
  )
}
