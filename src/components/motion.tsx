import { animate, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Thin gradient bar at the top of the page that fills as you scroll. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 })
  return <motion.div aria-hidden className="beam fixed inset-x-0 top-0 z-[60] h-[3px] origin-left" style={{ scaleX }} />
}

/** Reveals text word by word, rising out of a soft blur. */
export function WordReveal({ text, className = '', delay = 0, wordClass }: { text: string; className?: string; delay?: number; wordClass?: (w: string, i: number) => string }) {
  const reduce = useReducedMotion()
  const words = text.split(' ')
  return (
    <span className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-top">
          <motion.span className={`inline-block ${wordClass?.(w, i) ?? ''}`}
            initial={reduce ? false : { y: '100%', opacity: 0, filter: 'blur(8px)' }}
            animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, delay: delay + i * 0.07, ease: [0.22, 1, 0.36, 1] }}>
            {w}{i < words.length - 1 ? '\u00a0' : ''}
          </motion.span>
        </span>
      ))}
    </span>
  )
}

/** Gently pulls its child toward the cursor. */
export function Magnetic({ children, strength = 0.3, className = '' }: { children: ReactNode; strength?: number; className?: string }) {
  const x = useMotionValue(0), y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 220, damping: 15 }), sy = useSpring(y, { stiffness: 220, damping: 15 })
  const reduce = useReducedMotion()
  return (
    <motion.div className={`inline-flex ${className}`} style={{ x: sx, y: sy }}
      onMouseMove={(e) => {
        if (reduce) return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * strength)
        y.set((e.clientY - r.top - r.height / 2) * strength)
      }}
      onMouseLeave={() => { x.set(0); y.set(0) }}>
      {children}
    </motion.div>
  )
}

/** Counts up to a number when it scrolls into view. */
export function CountUp({ to, duration = 1.4, suffix = '', className = '' }: { to: number; duration?: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const [v, setV] = useState(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!inView) return
    if (reduce) { setV(to); return }
    const c = animate(0, to, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (n) => setV(Math.round(n)) })
    return () => c.stop()
  }, [inView, to, duration, reduce])
  return <span ref={ref} className={className}>{v.toLocaleString()}{suffix}</span>
}

/** A soft violet light that follows the cursor across its area. */
export function Spotlight({ className = '', size = 520, color = 'rgba(125,67,255,0.16)' }: { className?: string; size?: number; color?: string }) {
  const mx = useMotionValue(-1000), my = useMotionValue(-1000)
  const bg = useMotionTemplate`radial-gradient(${size}px circle at ${mx}px ${my}px, ${color}, transparent 70%)`
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); mx.set(e.clientX - r.left); my.set(e.clientY - r.top) }
    const leave = () => { mx.set(-1000); my.set(-1000) }
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) }
  }, [mx, my])
  return <motion.div ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 ${className}`} style={{ background: bg }} />
}

/** Mounts children only once near the viewport, and reports whether they are visible (to pause 3D). */
export function useNearView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const near = useInView(ref, { once: true, margin: '300px' })
  const visible = useInView(ref, { margin: '0px' })
  return { ref, near, visible }
}
