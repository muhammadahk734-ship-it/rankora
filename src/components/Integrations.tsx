import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { Bot, Braces, Cloud, Database, FileSpreadsheet, Gauge, Globe2, Search, Share2, Type, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { LogoMark } from './Logo'

/** Real services Rankora connects to. Names only: Rankora isn't affiliated with or endorsed by these companies. */
interface Service { name: string; short: string; role: string; icon: LucideIcon; color: string; status: 'Built in' | 'Add a key' }
const INNER: Service[] = [
  { name: 'Google PageSpeed', short: 'PageSpeed', role: 'Core Web Vitals & speed scores', icon: Gauge, color: '#1a73e8', status: 'Add a key' },
  { name: 'Google Search', short: 'Google Search', role: 'Live rank tracking (via Serper)', icon: Search, color: '#ea4335', status: 'Add a key' },
  { name: 'Google Gemini', short: 'Gemini', role: 'AI reports, briefs & chat', icon: Bot, color: '#7d43ff', status: 'Add a key' },
  { name: 'Google Autocomplete', short: 'Autocomplete', role: 'Real keyword ideas', icon: Type, color: '#34a853', status: 'Built in' },
]
const OUTER: Service[] = [
  { name: 'DuckDuckGo', short: 'DuckDuckGo', role: 'Free rankings & ideas', icon: Globe2, color: '#de5833', status: 'Built in' },
  { name: 'Supabase', short: 'Supabase', role: 'Accounts, usage & live sync', icon: Database, color: '#3ecf8e', status: 'Built in' },
  { name: 'Vercel', short: 'Vercel', role: 'Fast global hosting', icon: Cloud, color: '#26114a', status: 'Built in' },
  { name: 'Schema.org', short: 'Schema.org', role: 'Structured data checks', icon: Braces, color: '#c98a0b', status: 'Built in' },
  { name: 'Open Graph', short: 'Open Graph', role: 'Social preview checks', icon: Share2, color: '#1877f2', status: 'Built in' },
  { name: 'Sheets & Excel', short: 'Sheets', role: 'CSV exports', icon: FileSpreadsheet, color: '#1f9d6b', status: 'Built in' },
]
export const SERVICES = [...INNER, ...OUTER]

function Badge({ s, compact }: { s: Service; compact?: boolean }) {
  return (
    <div className={`flex items-center rounded-2xl border border-white/70 bg-white shadow-[0_12px_30px_-12px_rgba(38,17,74,.45)] ${compact ? 'gap-1.5 px-2 py-1.5' : 'gap-2.5 px-3 py-2'}`}>
      <span className={`grid shrink-0 place-items-center rounded-xl text-white shadow-sm ${compact ? 'size-6 rounded-lg' : 'size-8'}`} style={{ background: `linear-gradient(135deg, ${s.color}, ${s.color}cc)` }}><s.icon size={compact ? 13 : 16} strokeWidth={2.2} /></span>
      <span className={`whitespace-nowrap font-display font-bold text-iris ${compact ? 'text-[11px]' : 'text-[13px]'}`}>{compact ? s.short : s.name}</span>
    </div>
  )
}

const TILT = 52 * (Math.PI / 180)

/** A 3D orbit drawn by projecting each badge every frame: depth sets size, blur and stacking, so nothing clips. */
export function IntegrationsOrbit() {
  const box = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLDivElement | null)[]>([])
  const [size, setSize] = useState(520)
  const paused = useRef(false)
  const t = useRef(0)
  const reduce = useReducedMotion()
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 18 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 120, damping: 18 })

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const rings = [
    { list: INNER, r: 0.25, speed: 0.14, offset: 0.3 },
    { list: OUTER, r: size < 460 ? 0.4 : 0.45, speed: 0.08, offset: 0 },
  ]
  const place = (dt: number) => {
    if (!paused.current && !reduce) t.current += dt / 1000
    let n = 0
    for (const ring of rings) {
      ring.list.forEach((_, i) => {
        const el = items.current[n++]
        if (!el) return
        const a = ring.offset + (i / ring.list.length) * Math.PI * 2 + t.current * ring.speed
        const R = ring.r * size
        const x = Math.cos(a) * R
        const depth = Math.sin(a)                 // -1 back … 1 front
        const y = depth * R * Math.cos(TILT)
        const scale = 0.8 + 0.28 * ((depth + 1) / 2)
        el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`
        el.style.zIndex = String(depth > 0 ? 20 + Math.round(depth * 10) : 1 + Math.round((depth + 1) * 5))
        el.style.opacity = String(0.55 + 0.45 * ((depth + 1) / 2))
        el.style.filter = depth < -0.35 ? `blur(${(-depth - 0.35) * 1.6}px)` : 'none'
      })
    }
  }
  useAnimationFrame((_, dt) => place(Math.min(dt, 50)))

  let n = 0
  return (
    <div ref={box} className="relative mx-auto aspect-[5/4] w-full max-w-[560px] [perspective:1200px] sm:aspect-square"
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5) }}
      onMouseEnter={() => { paused.current = true }} onMouseLeave={() => { paused.current = false; mx.set(0); my.set(0) }}
      role="img" aria-label={`Rankora connects to ${SERVICES.map((s) => s.name).join(', ')}`}>
      <div className="pointer-events-none absolute inset-[14%] rounded-full bg-[radial-gradient(circle,rgba(125,67,255,.24),transparent_65%)] blur-2xl" />
      <motion.div style={{ rotateX: rx, rotateY: ry }} className="absolute inset-0">
        {rings.map((ring) => (
          <div key={ring.r} className="pointer-events-none absolute left-1/2 top-1/2 rounded-full border border-dashed border-violet/30"
            style={{ width: ring.r * size * 2, height: ring.r * size * 2 * Math.cos(TILT), transform: 'translate(-50%, -50%)' }} />
        ))}
        <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="core-pulse grid size-24 place-items-center rounded-[26px] bg-gradient-to-br from-violet via-[#5a1fc0] to-amethyst md:size-28 md:rounded-[28px]">
            <div className="grid size-[68px] place-items-center rounded-[20px] bg-white md:size-20 md:rounded-[22px]"><LogoMark size={40} /></div>
          </div>
        </div>
        {rings.flatMap((ring) => ring.list.map((s) => {
          const i = n++
          return <div key={s.name} ref={(el) => { items.current[i] = el }} className="absolute left-1/2 top-1/2 will-change-transform"><Badge s={s} compact={size < 460} /></div>
        }))}
      </motion.div>
    </div>
  )
}

export function IntegrationCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {SERVICES.map((s, i) => (
        <motion.div key={s.name} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -40px 0px' }} transition={{ delay: (i % 5) * 0.05 }}
          className="group flex items-center gap-3 rounded-card border border-mist bg-white p-3.5 transition hover:-translate-y-1 hover:border-violet/40 hover:shadow-[0_16px_40px_-18px_rgba(38,17,74,.4)] lg:flex-col lg:items-start lg:gap-2.5 lg:p-4">
          <div className="flex items-center justify-between gap-2 lg:w-full">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl text-white shadow-sm transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-110" style={{ background: `linear-gradient(135deg, ${s.color}, ${s.color}cc)` }}><s.icon size={18} /></span>
            <span className={`pill hidden !px-2 !py-0.5 text-[10px] lg:inline-flex ${s.status === 'Built in' ? 'bg-[#e7f6ef] text-good' : 'bg-mistv text-amethyst'}`}>{s.status}</span>
          </div>
          <span className="min-w-0 flex-1 lg:w-full"><span className="block font-semibold text-iris">{s.name}</span><span className="block text-xs leading-snug text-slate">{s.role}</span></span>
          <span className={`pill shrink-0 !px-2 !py-0.5 text-[10px] lg:hidden ${s.status === 'Built in' ? 'bg-[#e7f6ef] text-good' : 'bg-mistv text-amethyst'}`}>{s.status}</span>
        </motion.div>
      ))}
    </div>
  )
}
