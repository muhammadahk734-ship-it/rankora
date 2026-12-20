import { ArrowRight, Bookmark, FileText, Gauge, Globe2, Search, Sparkles, TrendingUp } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../../lib/storage'
import { displayName, useAuth } from '../../lib/auth'
import { StatCard, difficultyColor, scoreColor } from '../../components/ui'
import { TrialBanner, WelcomeTrial } from '../../components/PlanUI'

function TrendChart({ points }: { points: { score: number; label: string }[] }) {
  const W = 640, H = 200, P = 28
  if (points.length < 2) {
    return <div className="grid h-[200px] place-items-center rounded-card bg-paper text-sm text-ash">Run at least two audits to see your score trend.</div>
  }
  const xs = (i: number) => P + (i * (W - P * 2)) / (points.length - 1)
  const ys = (s: number) => H - P - (s / 100) * (H - P * 2)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i)},${ys(p.score)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[200px] w-full" role="img" aria-label="Audit score trend">
      <defs>
        <linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d43ff" stopOpacity=".22" /><stop offset="1" stopColor="#7d43ff" stopOpacity="0" /></linearGradient>
        <linearGradient id="line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b99aff" /><stop offset="1" stopColor="#3e0079" /></linearGradient>
      </defs>
      {[0, 50, 100].map((g) => (
        <g key={g}><line x1={P} x2={W - P} y1={ys(g)} y2={ys(g)} stroke="#e6e2e3" strokeDasharray="3 4" /><text x={4} y={ys(g) + 4} fontSize="10" fill="#9491a1">{g}</text></g>
      ))}
      <path d={`${d} L${xs(points.length - 1)},${H - P} L${xs(0)},${H - P} Z`} fill="url(#area)" />
      <path d={d} fill="none" stroke="url(#line)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={xs(i)} cy={ys(p.score)} r="4.5" fill="#fff" stroke="#3e0079" strokeWidth="2" />
          <title>{`${p.label}: ${p.score}`}</title>
        </g>
      ))}
    </svg>
  )
}

export default function Dashboard() {
  const audits = useStore((s) => s.audits)
  const keywords = useStore((s) => s.keywords)
  const drafts = useStore((s) => s.drafts)
  const nav = useNavigate()
  const { user } = useAuth()
  const first = user ? displayName(user).split(' ')[0] : ''
  const [url, setUrl] = useState('')
  const avg = audits.length ? Math.round(audits.reduce((a, b) => a + b.score, 0) / audits.length) : 0
  const trend = [...audits].reverse().slice(-12).map((a) => ({ score: a.score, label: a.host }))
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const go = (e: FormEvent) => { e.preventDefault(); if (url.trim()) nav(`/app/audit?url=${encodeURIComponent(url.trim())}`) }

  return (
    <>
      <WelcomeTrial />
      <TrialBanner />
      <div className="wash relative mb-7 overflow-hidden rounded-large p-6 ring-1 ring-mist md:p-9">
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Gauge size={16} />} label="Audits run" value={audits.length} hint="Stored in this browser" />
        <StatCard icon={<TrendingUp size={16} />} label="Average score" value={audits.length ? avg : '—'} hint={audits.length ? `Latest: ${audits[0].score}` : 'Run your first audit'} />
        <StatCard icon={<Bookmark size={16} />} label="Saved keywords" value={keywords.length} hint="From keyword research" />
        <StatCard icon={<FileText size={16} />} label="Drafts" value={drafts.length} hint="From content optimizer" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card-line p-5">
          <div className="mb-3 flex items-center justify-between"><h3 className="text-[20px]">Score trend</h3><Link to="/app/reports" className="text-sm font-medium text-amethyst">All reports →</Link></div>
          <TrendChart points={trend} />
        </div>
        <div className="card-line p-5">
          <h3 className="text-[20px]">Quick tools</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[[Gauge, 'Site Audit', '/app/audit'], [Search, 'Keywords', '/app/keywords'], [FileText, 'Content', '/app/content'], [Sparkles, 'SERP Preview', '/app/serp']].map(([I, l, to]: any) => (
              <Link key={l} to={to} className="group rounded-card border border-mist p-4 transition hover:border-lavender hover:shadow-[var(--shadow-violet)]">
                <span className="grid size-9 place-items-center rounded-card bg-mistv text-amethyst transition group-hover:bg-iris group-hover:text-white"><I size={17} /></span>
                <div className="mt-3 text-sm font-medium text-iris">{l}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="card-line overflow-hidden">
          <div className="border-b border-mist px-5 py-4"><h3 className="text-[20px]">Recent audits</h3></div>
          {audits.length === 0 ? <p className="px-5 py-10 text-center text-sm text-ash">No audits yet. <Link to="/app/audit" className="text-amethyst">Run one →</Link></p> : (
            <table className="w-full text-sm">
              <tbody>
                {audits.slice(0, 6).map((a, i) => (
                  <tr key={a.id} className={`border-b border-mist last:border-0 ${i % 2 ? 'bg-paper' : ''}`}>
                    <td className="px-5 py-3"><Link to={`/app/audit?id=${a.id}`} className="font-medium text-iris hover:text-amethyst">{a.host}</Link><div className="text-xs text-ash">{new Date(a.at).toLocaleDateString()}</div></td>
                    <td className="px-5 py-3 text-right"><span className="pill text-white" style={{ background: scoreColor(a.score) }}>{a.score}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card-line overflow-hidden">
          <div className="border-b border-mist px-5 py-4"><h3 className="text-[20px]">Saved keywords</h3></div>
          {keywords.length === 0 ? <p className="px-5 py-10 text-center text-sm text-ash">Bookmark keywords in <Link to="/app/keywords" className="text-amethyst">Keyword Research →</Link></p> : (
            <table className="w-full text-sm">
              <tbody>
                {keywords.slice(0, 6).map((k, i) => (
                  <tr key={k.keyword} className={`border-b border-mist last:border-0 ${i % 2 ? 'bg-paper' : ''}`}>
                    <td className="px-5 py-3 font-medium text-iris">{k.keyword}</td>
                    <td className="px-5 py-3 text-xs text-slate">{k.intent}</td>
                    <td className="px-5 py-3 text-right"><span className="inline-flex items-center gap-1.5 text-slate"><span className="size-2 rounded-full" style={{ background: difficultyColor(k.difficulty) }} />KD {k.difficulty}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  )
}
