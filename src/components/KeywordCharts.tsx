import { motion } from 'framer-motion'
import { useMemo, useState, type ReactNode } from 'react'
import type { KeywordIdea } from '../lib/api'
import { INTENT_ORDER, estVolume, fmtVol, quickWins } from '../lib/kw'
import { difficultyColor, difficultyLabel } from './ui'

/* Shared tokens (brand surfaces + validated two-series pair for the scatter) */
const INK = '#26114a', INK2 = '#615e6e', GRID = '#ece9f3', VIOLET = '#6a4ce2', WIN = '#00b894'

function Tip({ x, y, children, w = 210 }: { x: string; y: string; children: ReactNode; w?: number }) {
  return (
    <div className="pointer-events-none absolute z-20 rounded-card bg-iris px-3 py-2 text-xs text-white shadow-xl" style={{ left: x, top: y, width: w, transform: 'translate(-50%, calc(-100% - 12px))' }}>
      {children}
    </div>
  )
}

export function ChartCard({ title, sub, children, legend }: { title: string; sub?: string; children: ReactNode; legend?: ReactNode }) {
  return (
    <div className="card-line p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="text-[18px]">{title}</h3>{sub && <p className="mt-1 text-xs text-ash">{sub}</p>}</div>
        {legend}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  )
}

/* ---------- 1. Opportunity map: difficulty (x) vs est. volume (y, log) ---------- */

export function OpportunityMap({ ideas }: { ideas: KeywordIdea[] }) {
  const W = 640, H = 340, L = 52, R = 16, T = 16, B = 40
  const [hover, setHover] = useState<KeywordIdea | null>(null)
  const { median, isWin } = useMemo(() => quickWins(ideas), [ideas])
  const vmax = Math.max(1000, ...ideas.map(estVolume))
  const lmin = 1, lmax = Math.ceil(Math.log10(vmax))
  const x = (kd: number) => L + (kd / 100) * (W - L - R)
  const y = (v: number) => T + (1 - (Math.log10(Math.max(10, v)) - lmin) / (lmax - lmin)) * (H - T - B)
  const wins = ideas.filter(isWin).length
  const ticksY = Array.from({ length: lmax - lmin + 1 }, (_, i) => 10 ** (lmin + i))
  const pts = ideas.map((k) => ({ k, cx: x(k.difficulty), cy: y(estVolume(k)), win: isWin(k) }))

  return (
    <ChartCard title="Opportunity map" sub="Each dot is a keyword. Top-left = easy to rank for and searched often."
      legend={<div className="flex gap-3 text-xs text-slate">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: WIN }} />Quick wins ({wins})</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border-2" style={{ borderColor: VIOLET }} />Other</span>
      </div>}>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Scatter of ${ideas.length} keywords by difficulty and estimated volume; ${wins} quick wins`}>
          {/* quick-win zone */}
          <rect x={x(0)} y={T} width={x(40) - x(0)} height={y(median) - T} fill={WIN} opacity={0.07} rx={6} />
          <text x={x(0) + 8} y={T + 16} fontSize="11" fontWeight={600} fill="#007a62">QUICK WINS</text>
          <text x={W - R - 8} y={T + 16} fontSize="11" fontWeight={600} fill={INK2} textAnchor="end">BIG BETS</text>
          <text x={x(0) + 8} y={H - B - 8} fontSize="11" fontWeight={600} fill={INK2}>LONG TAIL</text>
          <text x={W - R - 8} y={H - B - 8} fontSize="11" fontWeight={600} fill={INK2} textAnchor="end">LOW PRIORITY</text>
          {ticksY.map((t) => (
            <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={GRID} /><text x={L - 8} y={y(t) + 4} fontSize="10" fill={INK2} textAnchor="end">{fmtVol(t)}</text></g>
          ))}
          {[0, 20, 40, 60, 80, 100].map((t) => (
            <g key={t}><line x1={x(t)} x2={x(t)} y1={T} y2={H - B} stroke={GRID} strokeDasharray={t === 40 ? '4 4' : undefined} />
              <text x={x(t)} y={H - B + 16} fontSize="10" fill={INK2} textAnchor="middle">{t}</text></g>
          ))}
          <text x={(L + W - R) / 2} y={H - 4} fontSize="11" fill={INK2} textAnchor="middle">Keyword difficulty (KD) →</text>
          <text transform={`translate(12 ${(T + H - B) / 2}) rotate(-90)`} fontSize="11" fill={INK2} textAnchor="middle">Est. monthly searches →</text>
          {pts.filter((p) => !p.win).map((p) => (
            <motion.circle key={p.k.keyword} cx={p.cx} cy={p.cy} r={hover === p.k ? 7 : 4.5} fill="#fff" stroke={VIOLET} strokeWidth={2}
              initial={{ opacity: 0 }} animate={{ opacity: hover && hover !== p.k ? 0.35 : 0.9 }} />
          ))}
          {pts.filter((p) => p.win).map((p) => (
            <motion.circle key={p.k.keyword} cx={p.cx} cy={p.cy} r={hover === p.k ? 7.5 : 5} fill={WIN} stroke="#fff" strokeWidth={2}
              initial={{ opacity: 0 }} animate={{ opacity: hover && hover !== p.k ? 0.4 : 1 }} />
          ))}
          {/* generous hit targets */}
          {pts.map((p) => (
            <circle key={'h' + p.k.keyword} cx={p.cx} cy={p.cy} r={11} fill="transparent" onPointerEnter={() => setHover(p.k)} onPointerLeave={() => setHover(null)} />
          ))}
        </svg>
        {hover && (() => {
          const p = pts.find((q) => q.k === hover)!
          return (
            <Tip x={`${(p.cx / W) * 100}%`} y={`${(p.cy / H) * 100}%`}>
              <div className="font-bold">{hover.keyword}</div>
              <div className="mt-1 grid grid-cols-2 gap-x-3 text-white/80">
                <span>Volume</span><b className="text-right text-white">~{fmtVol(estVolume(hover))}/mo</b>
                <span>KD</span><b className="text-right text-white">{hover.difficulty} · {difficultyLabel(hover.difficulty)}</b>
                <span>Opportunity</span><b className="text-right text-white">{hover.opportunity}</b>
                <span>Intent</span><b className="text-right text-white">{hover.intent}</b>
              </div>
              {p.win && <div className="mt-1.5 font-semibold text-[#5eead4]">★ Quick win</div>}
            </Tip>
          )
        })()}
      </div>
    </ChartCard>
  )
}

/* ---------- 2. Difficulty distribution: 10 KD bins, coloured by level ---------- */

const LEVELS = [['Easy', 0], ['Possible', 30], ['Hard', 55], ['Very hard', 75]] as const

export function DifficultyChart({ ideas }: { ideas: KeywordIdea[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const bins = Array.from({ length: 10 }, (_, i) => {
    const list = ideas.filter((k) => Math.min(9, Math.floor(k.difficulty / 10)) === i)
    return { i, from: i * 10, to: i * 10 + 9, n: list.length, vol: list.reduce((a, k) => a + estVolume(k), 0) }
  })
  const max = Math.max(1, ...bins.map((b) => b.n))
  const W = 420, H = 300, L = 8, B = 28, T = 18, gap = 2
  const bw = (W - L * 2) / 10
  return (
    <ChartCard title="Difficulty spread" sub="How many keywords sit at each difficulty level."
      legend={<div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate">{LEVELS.map(([l, v]) => <span key={l} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: difficultyColor(v) }} />{l}</span>)}</div>}>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Histogram of keyword difficulty">
          <line x1={L} x2={W - L} y1={H - B} y2={H - B} stroke="#d9d5e3" />
          {bins.map((b) => {
            const h = (b.n / max) * (H - B - T)
            const bx = L + b.i * bw + gap / 2
            return (
              <g key={b.i} onPointerEnter={() => setHover(b.i)} onPointerLeave={() => setHover(null)}>
                <rect x={L + b.i * bw} y={T - 10} width={bw} height={H - B - T + 10} fill="transparent" />
                <motion.path fill={difficultyColor(b.from)} opacity={hover === null || hover === b.i ? 1 : 0.45}
                  initial={{ d: `M${bx},${H - B} h${bw - gap} v0 h${-(bw - gap)} Z` }}
                  animate={{ d: h ? `M${bx},${H - B} v${-(h - 4)} q0,-4 4,-4 h${bw - gap - 8} q4,0 4,4 v${h - 4} Z` : `M${bx},${H - B} h${bw - gap} v0 h${-(bw - gap)} Z` }}
                  transition={{ duration: 0.7, delay: b.i * 0.04, ease: [0.22, 1, 0.36, 1] }} />
                {b.n > 0 && <text x={bx + (bw - gap) / 2} y={H - B - h - 5} fontSize="10" fill={INK} textAnchor="middle" fontWeight={600}>{b.n}</text>}
                <text x={bx + (bw - gap) / 2} y={H - B + 15} fontSize="10" fill={INK2} textAnchor="middle">{b.from}</text>
              </g>
            )
          })}
        </svg>
        {hover !== null && (
          <Tip x={`${((L + hover * bw + bw / 2) / W) * 100}%`} y={`${(((H - B) - (bins[hover].n / max) * (H - B - T)) / H) * 100}%`} w={180}>
            <div className="font-bold">KD {bins[hover].from}–{bins[hover].to} · {difficultyLabel(bins[hover].from)}</div>
            <div className="mt-1 text-white/80">{bins[hover].n} keywords ({Math.round((bins[hover].n / ideas.length) * 100)}%)</div>
            <div className="text-white/80">~{fmtVol(bins[hover].vol)} searches/mo combined</div>
          </Tip>
        )}
      </div>
    </ChartCard>
  )
}

/* ---------- 3. Search intent: share, volume and avg KD per intent ---------- */

export function IntentChart({ ideas }: { ideas: KeywordIdea[] }) {
  const rows = INTENT_ORDER.map((it) => {
    const list = ideas.filter((k) => k.intent === it)
    return { it, n: list.length, vol: list.reduce((a, k) => a + estVolume(k), 0), kd: list.length ? Math.round(list.reduce((a, k) => a + k.difficulty, 0) / list.length) : 0 }
  }).filter((r) => r.n)
  const max = Math.max(1, ...rows.map((r) => r.n))
  const hint: Record<string, string> = { Informational: 'Blog posts & guides', Commercial: 'Comparisons & reviews', Transactional: 'Product & pricing pages', Navigational: 'Brand searches' }
  return (
    <ChartCard title="Search intent" sub="What people want when they search — and the page type that fits.">
      <div className="space-y-4">
        {rows.map((r, i) => (
          <div key={r.it} title={`${r.n} keywords · ~${fmtVol(r.vol)} searches/mo · avg KD ${r.kd}`}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-iris">{r.it} <span className="text-xs font-normal text-ash">· {hint[r.it]}</span></span>
              <span className="shrink-0 text-xs text-slate"><b className="text-iris">{Math.round((r.n / ideas.length) * 100)}%</b> · {r.n}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-pill bg-mistv">
              <motion.div className="h-full rounded-pill" style={{ background: VIOLET }} initial={{ width: 0 }} whileInView={{ width: `${(r.n / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.08 }} />
            </div>
            <div className="mt-1 flex gap-4 text-[11px] text-ash"><span>~{fmtVol(r.vol)} searches/mo</span><span>avg KD {r.kd} · {difficultyLabel(r.kd)}</span></div>
          </div>
        ))}
      </div>
    </ChartCard>
  )
}

/* ---------- 4. KD gauge: semicircle for the seed's average difficulty ---------- */

export function KdGauge({ value, label = 'Average difficulty' }: { value: number; label?: string }) {
  const r = 70, cx = 90, cy = 86, c = Math.PI * r
  const segs = [[0, 30], [30, 55], [55, 75], [75, 100]] as const
  const ang = Math.PI * (1 - value / 100)
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 180 100" className="w-full max-w-[220px]" role="img" aria-label={`${label}: ${value} of 100, ${difficultyLabel(value)}`}>
        {segs.map(([a, b]) => (
          <path key={a} d={`M${cx - r},${cy} A${r},${r} 0 0 1 ${cx + r},${cy}`} fill="none" stroke={difficultyColor(a)} strokeWidth={14}
            strokeDasharray={`${((b - a) / 100) * c - 2} ${c}`} strokeDashoffset={-(a / 100) * c} />
        ))}
        <motion.line x1={cx} y1={cy} stroke={INK} strokeWidth={3} strokeLinecap="round"
          initial={{ x2: cx - r + 14, y2: cy }} animate={{ x2: cx + Math.cos(ang) * (r - 14), y2: cy - Math.sin(ang) * (r - 14) }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
        <circle cx={cx} cy={cy} r={6} fill={INK} />
      </svg>
      <div className="-mt-1 text-center"><div className="font-display text-[30px] leading-none text-iris">{value}</div><div className="mt-1 text-xs text-slate">{label} · {difficultyLabel(value)}</div></div>
    </div>
  )
}
