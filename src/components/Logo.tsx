import { Link } from 'react-router-dom'

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lg-r" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#b99aff" />
          <stop offset="1" stopColor="#7d43ff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="#26114a" />
      <rect x="7" y="17" width="4.5" height="8" rx="1.5" fill="url(#lg-r)" />
      <rect x="13.75" y="12" width="4.5" height="13" rx="1.5" fill="url(#lg-r)" />
      <rect x="20.5" y="7" width="4.5" height="18" rx="1.5" fill="url(#lg-r)" />
    </svg>
  )
}

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Rankora home">
      <LogoMark />
      <span className="font-display text-[20px] font-semibold tracking-tight text-iris">rankora</span>
    </Link>
  )
}
