import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion'
import type { PointerEvent } from 'react'

export type Brand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'card'

export function detectBrand(num: string): Brand {
  const n = num.replace(/\D/g, '')
  if (/^4/.test(n)) return 'visa'
  if (/^(5[1-5]|2[2-7])/.test(n)) return 'mastercard'
  if (/^3[47]/.test(n)) return 'amex'
  if (/^(6011|65|64[4-9])/.test(n)) return 'discover'
  return 'card'
}
export const brandName: Record<Brand, string> = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', discover: 'Discover', card: 'Card' }

/** Groups digits like a real card: 4-6-5 for Amex, 4-4-4-4 otherwise. */
export function formatCardNumber(raw: string) {
  const n = raw.replace(/\D/g, '')
  if (detectBrand(n) === 'amex') return [n.slice(0, 4), n.slice(4, 10), n.slice(10, 15)].filter(Boolean).join(' ')
  return n.slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
}

function BrandMark({ brand, className = '' }: { brand: Brand; className?: string }) {
  if (brand === 'mastercard') return (
    <span className={`flex ${className}`}><span className="size-8 rounded-full bg-[#eb001b]/90" /><span className="-ml-3.5 size-8 rounded-full bg-[#f79e1b]/90 mix-blend-screen" /></span>
  )
  if (brand === 'visa') return <span className={`font-display text-[26px] font-bold italic tracking-tight text-white ${className}`}>VISA</span>
  if (brand === 'amex') return <span className={`rounded bg-white/90 px-2 py-0.5 text-[13px] font-black tracking-wider text-[#1f6fd1] ${className}`}>AMEX</span>
  if (brand === 'discover') return <span className={`text-[15px] font-bold tracking-wide text-white ${className}`}>DISCOVER</span>
  return <span className={`text-sm font-semibold tracking-widest text-white/70 ${className}`}>RANKORA</span>
}

const skins: Record<Brand, string> = {
  visa: 'linear-gradient(135deg,#26114a 0%,#3e0079 45%,#7d43ff 100%)',
  mastercard: 'linear-gradient(135deg,#1c1033 0%,#5b1a6e 50%,#d14b8f 100%)',
  amex: 'linear-gradient(135deg,#0f2b52 0%,#1f5fa8 55%,#69a7ef 100%)',
  discover: 'linear-gradient(135deg,#2b1a0e 0%,#a2561c 55%,#f2a65a 100%)',
  card: 'linear-gradient(135deg,#26114a 0%,#4b1f8f 55%,#b99aff 100%)',
}

export function CreditCard3D({ number, name, expiry, cvc, flipped }: { number: string; name: string; expiry: string; cvc: string; flipped: boolean }) {
  const brand = detectBrand(number)
  const digits = number.replace(/\D/g, '')
  const groups = brand === 'amex' ? [4, 6, 5] : [4, 4, 4, 4]

  // Pointer tilt + glare
  const mx = useMotionValue(0.5), my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [12, -12]), { stiffness: 150, damping: 15 })
  const ry = useSpring(useTransform(mx, [0, 1], [-16, 16]), { stiffness: 150, damping: 15 })
  const gx = useTransform(mx, [0, 1], ['0%', '100%']), gy = useTransform(my, [0, 1], ['0%', '100%'])
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,.35), transparent 55%)`
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width); my.set((e.clientY - r.top) / r.height)
  }
  const reset = () => { mx.set(0.5); my.set(0.5) }

  let i = 0
  return (
    <div className="w-full max-w-[400px] [perspective:1200px]" onPointerMove={move} onPointerLeave={reset}>
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}>
        <motion.div className="relative aspect-[1.586/1] w-full" style={{ transformStyle: 'preserve-3d' }}
          animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }}>
          {/* Front */}
          <div className="absolute inset-0 overflow-hidden rounded-[18px] p-6 text-white shadow-[0_30px_60px_-20px_rgba(20,0,60,.7)] [backface-visibility:hidden]"
            style={{ background: skins[brand], transition: 'background .5s' }}>
            <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 size-64 rounded-full bg-white/5" />
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: glare }} />
            <div className="relative flex h-full flex-col" style={{ transform: 'translateZ(30px)' }}>
              <div className="flex items-start justify-between">
                <svg width="46" height="34" viewBox="0 0 46 34" aria-hidden>
                  <rect x="1" y="1" width="44" height="32" rx="6" fill="#e9c77b" stroke="#b89443" />
                  <path d="M1 12h14M1 22h14M31 12h14M31 22h14M15 1v32M31 1v32M15 17h16" stroke="#b89443" strokeWidth="1.2" fill="none" />
                </svg>
                <AnimatePresence mode="wait">
                  <motion.span key={brand} initial={{ opacity: 0, y: -8, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.8 }}>
                    <BrandMark brand={brand} />
                  </motion.span>
                </AnimatePresence>
              </div>
              <div className="mt-auto flex gap-3.5 font-mono text-[clamp(16px,4.6vw,22px)] tracking-[0.08em]" aria-label="Card number preview">
                {groups.map((len, gi) => (
                  <span key={gi} className="flex">
                    {Array.from({ length: len }).map(() => {
                      const idx = i++
                      const ch = idx < digits.length ? digits[idx] : '•'
                      return (
                        <AnimatePresence key={idx} mode="popLayout" initial={false}>
                          <motion.span key={ch} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: idx < digits.length ? 1 : 0.5 }} exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.18 }}>{ch}</motion.span>
                        </AnimatePresence>
                      )
                    })}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex items-end justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-widest text-white/60">Card holder</div>
                  <div className="mt-1 truncate text-sm font-medium uppercase tracking-wider">{name || 'Your name'}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[10px] uppercase tracking-widest text-white/60">Expires</div>
                  <div className="mt-1 font-mono text-sm">{expiry || 'MM/YY'}</div>
                </div>
              </div>
            </div>
          </div>
          {/* Back */}
          <div className="absolute inset-0 overflow-hidden rounded-[18px] text-white shadow-[0_30px_60px_-20px_rgba(20,0,60,.7)] [backface-visibility:hidden] [transform:rotateY(180deg)]"
            style={{ background: skins[brand] }}>
            <div className="mt-7 h-11 bg-[#120720]" />
            <div className="mx-6 mt-5 flex items-center gap-3">
              <div className="h-9 flex-1 rounded bg-[repeating-linear-gradient(135deg,#f4f1ff_0_6px,#e4defa_6px_12px)]" />
              <div className="grid h-9 w-16 place-items-center rounded bg-white font-mono text-sm italic text-iris">{cvc || '•••'}</div>
            </div>
            <div className="mx-6 mt-2 text-right text-[10px] uppercase tracking-widest text-white/60">Security code</div>
            <div className="absolute bottom-5 right-6"><BrandMark brand={brand} /></div>
            <p className="absolute bottom-5 left-6 max-w-[55%] text-[9px] leading-snug text-white/50">Test card preview. Rankora checkout runs in test mode and never stores card numbers.</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
