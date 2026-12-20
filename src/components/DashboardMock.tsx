import { BarChart3, FileText, Gauge, LayoutGrid, Search, Sparkles } from 'lucide-react'
import { Meter, ScoreRing, SeverityIcon } from './ui'
import { LogoMark } from './Logo'

const issues = [
  { s: 'fail' as const, t: 'Missing meta description', p: '/pricing', c: 'Meta' },
  { s: 'warn' as const, t: 'Title over 60 characters', p: '/blog/seo-guide', c: 'Meta' },
  { s: 'warn' as const, t: '7 images without alt text', p: '/features', c: 'Content' },
  { s: 'pass' as const, t: 'Structured data detected', p: '/', c: 'Technical' },
  { s: 'fail' as const, t: '3 render-blocking scripts', p: '/docs', c: 'Performance' },
]
const kws = [
  { k: 'seo audit checklist', i: 86, d: 34, t: 'Info' },
  { k: 'best keyword research tool', i: 74, d: 68, t: 'Comm.' },
  { k: 'how to improve page speed', i: 69, d: 41, t: 'Info' },
  { k: 'meta description length', i: 58, d: 22, t: 'Info' },
]

export function DashboardMock() {
  return (
    <div className="card overflow-hidden text-left ring-1 ring-mist/70">
      <div className="flex items-center gap-2 border-b border-mist bg-paper px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-[#ff6159]" /><span className="size-2.5 rounded-full bg-[#ffbd2e]" /><span className="size-2.5 rounded-full bg-[#28c941]" />
        <div className="mx-auto hidden w-72 items-center gap-2 rounded-pill bg-white px-3 py-1 text-[11px] text-ash ring-1 ring-mist sm:flex">
          <Search size={11} /> app.rankora.io/audit/acme-store
        </div>
      </div>
      <div className="grid grid-cols-[52px_1fr] md:grid-cols-[188px_1fr]">
        <aside className="border-r border-mist bg-white p-2.5 md:p-3">
          <div className="mb-4 flex items-center gap-2 px-1"><LogoMark size={22} /><span className="hidden font-display text-sm font-semibold text-iris md:inline">rankora</span></div>
          {[[LayoutGrid, 'Overview'], [Gauge, 'Site Audit', true], [Search, 'Keywords'], [FileText, 'Content'], [BarChart3, 'Reports'], [Sparkles, 'SERP Preview']].map(([I, l, a]: any) => (
            <div key={l} className={`mb-0.5 flex items-center gap-2.5 rounded-card px-2 py-2 text-xs font-medium ${a ? 'bg-mistv text-amethyst' : 'text-slate'}`}>
              <I size={15} /><span className="hidden md:inline">{l}</span>
            </div>
          ))}
        </aside>
        <div className="min-w-0 bg-paper/60 p-3 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] text-ash">Site audit · just now</div>
              <div className="font-display text-lg text-iris">acme-store.com</div>
            </div>
            <span className="pill pill-accent">27 checks · 1.2s</span>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[auto_1fr]">
            <div className="card-line flex items-center gap-4 p-4">
              <ScoreRing score={82} size={104} stroke={9} />
              <div className="space-y-2 text-[11px] text-slate">
                <div><b className="text-iris">14</b> passed</div>
                <div><b className="text-warnc">6</b> warnings</div>
                <div><b className="text-bad">3</b> critical</div>
              </div>
            </div>
            <div className="card-line grid grid-cols-2 gap-x-5 gap-y-3 p-4 sm:grid-cols-3">
              {[['Meta', 74], ['Content', 88], ['Technical', 91], ['Links', 79], ['Social', 62], ['Performance', 84]].map(([n, v]) => (
                <div key={n as string}>
                  <div className="mb-1.5 flex justify-between text-[11px]"><span className="text-slate">{n}</span><b className="text-iris">{v}</b></div>
                  <Meter value={v as number} />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-[1.25fr_1fr]">
            <div className="card-line overflow-hidden">
              <div className="border-b border-mist px-4 py-2.5 text-[11px] font-medium uppercase tracking-wide text-slate">Top issues</div>
              {issues.map((r, i) => (
                <div key={r.t} className={`flex items-center gap-3 border-b border-mist px-4 py-2.5 text-xs last:border-0 ${i % 2 ? 'bg-paper' : 'bg-white'}`}>
                  <SeverityIcon s={r.s} size={15} />
                  <span className="min-w-0 flex-1 truncate font-medium text-iris">{r.t}</span>
                  <span className="hidden truncate text-ash sm:inline">{r.p}</span>
                  <span className="pill pill-neutral !py-0.5 !text-[10px]">{r.c}</span>
                </div>
              ))}
            </div>
            <div className="card-line hidden overflow-hidden sm:block">
              <div className="grid grid-cols-[1fr_44px_44px] border-b border-mist px-4 py-2.5 text-[11px] font-medium uppercase tracking-wide text-slate"><span>Keyword</span><span>Int.</span><span>KD</span></div>
              {kws.map((k, i) => (
                <div key={k.k} className={`grid grid-cols-[1fr_44px_44px] items-center border-b border-mist px-4 py-2.5 text-xs last:border-0 ${i % 2 ? 'bg-paper' : 'bg-white'}`}>
                  <span className="truncate pr-2 font-medium text-iris">{k.k}</span>
                  <span className="text-slate">{k.i}</span>
                  <span className="flex items-center gap-1.5 text-slate"><span className="size-1.5 rounded-full" style={{ background: k.d < 30 ? '#1f9d6b' : k.d < 55 ? '#7d43ff' : '#c98a0b' }} />{k.d}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
