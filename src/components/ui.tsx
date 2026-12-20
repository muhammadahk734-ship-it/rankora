import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Severity } from '../lib/api'
import { CountUp } from './motion'

export const scoreColor = (s: number) => (s >= 80 ? '#1f9d6b' : s >= 50 ? '#c98a0b' : '#d1435b')
export const scoreLabel = (s: number) => (s >= 90 ? 'Excellent' : s >= 80 ? 'Good' : s >= 50 ? 'Needs work' : 'Poor')

export function ScoreRing({ score, size = 140, stroke = 12, label, sub }: { score: number; size?: number; stroke?: number; label?: string; sub?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = scoreColor(score)
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#b99aff" />
            <stop offset="100%" stopColor="#7d43ff" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#edecff" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#ring-${size})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (c * score) / 100 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-display text-iris" style={{ fontSize: size * 0.3 }}><CountUp key={score} to={score} duration={1.2} /></div>
          {label !== undefined ? <div className="text-xs font-medium" style={{ color }}>{label}</div> : <div className="text-xs font-medium" style={{ color }}>{scoreLabel(score)}</div>}
          {sub && <div className="text-[11px] text-ash">{sub}</div>}
        </div>
      </div>
    </div>
  )
}

export function Meter({ value, color, className = '' }: { value: number; color?: string; className?: string }) {
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-pill bg-mistv ${className}`}>
      <motion.div className="h-full rounded-pill" style={{ background: color || 'linear-gradient(90deg,#b99aff,#7d43ff)' }}
        initial={{ width: 0 }} animate={{ width: `${Math.max(2, Math.min(100, value))}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  )
}

export function SectionHeading({ tag, title, sub, center = true }: { tag?: string; title: ReactNode; sub?: ReactNode; center?: boolean }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      {tag && <span className="pill pill-accent mb-5">{tag}</span>}
      <h2 className="text-[34px] md:text-[48px]">{title}</h2>
      {sub && <p className="mt-5 text-[17px] text-slate">{sub}</p>}
    </div>
  )
}

const sevMap = {
  pass: { icon: CheckCircle2, cls: 'bg-[#e6f6ef] text-good', text: 'Passed' },
  warn: { icon: AlertTriangle, cls: 'bg-[#fcf3df] text-warnc', text: 'Warning' },
  fail: { icon: XCircle, cls: 'bg-[#fbe7ea] text-bad', text: 'Critical' },
  info: { icon: Info, cls: 'bg-mistv text-amethyst', text: 'Notice' },
} as const

export function SeverityBadge({ s, compact }: { s: Severity; compact?: boolean }) {
  const m = sevMap[s]
  return (
    <span className={`pill ${m.cls}`}>
      <m.icon size={13} strokeWidth={2.4} />
      {!compact && m.text}
    </span>
  )
}
export function SeverityIcon({ s, size = 18 }: { s: Severity; size?: number }) {
  const m = sevMap[s]
  const color = s === 'pass' ? '#1f9d6b' : s === 'warn' ? '#c98a0b' : s === 'fail' ? '#d1435b' : '#3e0079'
  return <m.icon size={size} color={color} strokeWidth={2.2} className="shrink-0" />
}

export function difficultyColor(d: number) { return d < 30 ? '#1f9d6b' : d < 55 ? '#7d43ff' : d < 75 ? '#c98a0b' : '#d1435b' }
export function difficultyLabel(d: number) { return d < 30 ? 'Easy' : d < 55 ? 'Possible' : d < 75 ? 'Hard' : 'Very hard' }

export function StatCard({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <motion.div className="card-line p-5" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -3 }} transition={{ duration: 0.4 }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate">{label}</span>
        <span className="grid size-8 place-items-center rounded-card bg-mistv text-amethyst">{icon}</span>
      </div>
      <div className="mt-3 font-display text-[30px] text-iris">{typeof value === 'number' ? <CountUp to={value} /> : value}</div>
      {hint && <div className="mt-1.5 text-xs text-ash">{hint}</div>}
    </motion.div>
  )
}

export function Empty({ icon, title, sub, action }: { icon: ReactNode; title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="card-line grid place-items-center px-6 py-16 text-center">
      <div className="grid size-14 place-items-center rounded-card bg-mistv text-amethyst">{icon}</div>
      <h3 className="mt-5 text-[22px]">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-slate">{sub}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}
