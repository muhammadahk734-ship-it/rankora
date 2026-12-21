import { AnimatePresence, motion } from 'framer-motion'
import { Gauge, Monitor, RotateCw, Smartphone, Timer, Users, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, type PageSpeedResult, type Rating, type Strategy } from '../lib/api'
import { Meter, ScoreRing } from './ui'
import { LimitNotice } from './PlanUI'
import { usePlan } from '../lib/plan'

const dot: Record<Rating, string> = { good: '#1f9d6b', average: '#c98a0b', poor: '#d1435b' }
const word: Record<Rating, string> = { good: 'Good', average: 'Needs improvement', poor: 'Poor' }

function Waiting({ strategy }: { strategy: Strategy }) {
  const [s, setS] = useState(0)
  useEffect(() => { const t = setInterval(() => setS((x) => x + 1), 1000); return () => clearInterval(t) }, [])
  return (
    <div className="px-5 py-10 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-card bg-mistv text-amethyst"><Zap className="animate-pulse" /></div>
      <p className="mt-4 text-sm font-medium text-iris">Google is loading the page in Lighthouse ({strategy})… {s}s</p>
      <p className="mt-1 text-xs text-ash">This usually takes 15–40 seconds.</p>
      <div className="mx-auto mt-5 h-1.5 max-w-sm overflow-hidden rounded-pill bg-mistv">
        <div className="h-full rounded-pill bg-gradient-to-r from-lavender to-violet transition-all duration-1000" style={{ width: `${Math.min(95, (s / 40) * 100)}%` }} />
      </div>
    </div>
  )
}

export function PageSpeedPanel({ url }: { url: string }) {
  const [strategy, setStrategy] = useState<Strategy>('mobile')
  const [data, setData] = useState<Partial<Record<Strategy, PageSpeedResult>>>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const req = useRef(0)
  const plan = usePlan()
  const [limited, setLimited] = useState(false)

  const run = async (st: Strategy) => {
    const id = ++req.current
    if (!plan.canUse('pagespeed')) { setLimited(true); setLoading(false); return }
    setLoading(true); setError(''); setLimited(false)
    try {
      const r = await api.pagespeed(url, st)
      if (id === req.current) { plan.consume('pagespeed'); setData((d) => ({ ...d, [st]: r })) }
    } catch (e: any) {
      if (id === req.current) { if (e.code === 'limit') setLimited(true); else setError(e.message) }
    } finally {
      if (id === req.current) setLoading(false)
    }
  }
  useEffect(() => { setData({}); run('mobile'); setStrategy('mobile') }, [url]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (st: Strategy) => { setStrategy(st); if (!data[st]) run(st) }
  const r = data[strategy]
  const scores = r ? ([['Performance', r.scores.performance], ['SEO', r.scores.seo], ['Accessibility', r.scores.accessibility], ['Best practices', r.scores.bestPractices]] as const) : []
  const maxSave = r?.opportunities[0]?.savingsMs || 1

  if (limited && !r) return <LimitNotice feature="pagespeed" compact />

  return (
    <div className="card-line overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist px-5 py-4">
        <div>
          <h3 className="flex items-center gap-2 text-[20px]"><Gauge size={19} className="text-amethyst" />Google PageSpeed Insights</h3>
          <p className="mt-1 text-xs text-ash">Lighthouse lab test and real-user Core Web Vitals, straight from Google.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-pill bg-paper p-1">
            {([['mobile', Smartphone], ['desktop', Monitor]] as const).map(([st, I]) => (
              <button key={st} onClick={() => pick(st)} className={`flex items-center gap-1.5 rounded-pill px-3 py-1 text-xs font-medium capitalize ${strategy === st ? 'bg-white text-iris shadow-[var(--shadow-soft)]' : 'text-slate'}`}><I size={13} />{st}</button>
            ))}
          </div>
          <button onClick={() => run(strategy)} disabled={loading} aria-label="Run again" className="btn btn-quiet btn-sm !px-3"><RotateCw size={14} className={loading ? 'animate-spin' : ''} /></button>
        </div>
      </div>

      {loading && <Waiting key={strategy} strategy={strategy} />}
      {!loading && error && (
        <div className="m-5 rounded-card border border-[#f1dfb5] bg-[#fdf8ec] p-4 text-sm text-warnc">
          <b>PageSpeed test didn't run.</b> {error}
          <button onClick={() => run(strategy)} className="ml-2 font-medium text-amethyst underline">Try again</button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!loading && r && (
          <motion.div key={strategy} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6 p-5">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {scores.map(([l, v]) => (
                <div key={l} className="flex flex-col items-center gap-2 rounded-card bg-paper p-4">
                  {v === null ? <div className="grid size-[92px] place-items-center text-sm text-ash">n/a</div> : <ScoreRing score={v} size={92} stroke={8} label="" />}
                  <span className="text-sm font-medium text-iris">{l}</span>
                </div>
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-[1fr_200px]">
              <div className="space-y-5">
                <div>
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-plum"><Users size={15} className="text-amethyst" />Real users · last 28 days
                    {r.field && <span className="pill pill-neutral !py-0.5 !text-[10px]">{r.field.scope === 'page' ? 'This page' : 'Whole site'}</span>}
                    {r.field?.overall && <span className="pill !py-0.5 !text-[10px] text-white" style={{ background: dot[r.field.overall] }}>Core Web Vitals {r.field.overall === 'good' ? 'passed' : 'failed'}</span>}
                  </h4>
                  {r.field ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {r.field.metrics.map((m) => (
                        <div key={m.id} className="flex items-center justify-between rounded-card border border-mist px-3.5 py-2.5 text-sm">
                          <span className="text-slate">{m.label}</span>
                          <span className="flex items-center gap-2 font-medium text-iris"><span className="size-2 rounded-full" style={{ background: dot[m.rating] }} title={word[m.rating]} />{m.value}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="rounded-card bg-paper px-3.5 py-3 text-sm text-ash">Google doesn't have enough real-user traffic data for this site yet. Lab results below still apply.</p>}
                </div>
                <div>
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-plum"><Timer size={15} className="text-amethyst" />Lab test · Lighthouse {r.lighthouseVersion}</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {r.lab.map((m) => (
                      <div key={m.id} className="flex items-center justify-between rounded-card border border-mist px-3.5 py-2.5 text-sm">
                        <span className="text-slate">{m.label}</span>
                        <span className="flex items-center gap-2 font-medium text-iris"><span className="size-2 rounded-full" style={{ background: dot[m.rating] }} title={word[m.rating]} />{m.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {r.screenshot && (
                <figure className="mx-auto w-full max-w-[200px]">
                  <img src={r.screenshot} alt={`How the page looked to Google on ${strategy}`} className="w-full rounded-card ring-1 ring-mist" />
                  <figcaption className="mt-1.5 text-center text-[11px] text-ash">Final render · {strategy}</figcaption>
                </figure>
              )}
            </div>

            {r.opportunities.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-bold text-plum">Biggest speed opportunities</h4>
                <ul className="space-y-2">
                  {r.opportunities.map((o) => (
                    <li key={o.id} className="grid grid-cols-[1fr_120px_60px] items-center gap-3 text-sm">
                      <span className="truncate text-iris">{o.title}</span>
                      <Meter value={(o.savingsMs / maxSave) * 100} color="#c98a0b" />
                      <span className="text-right text-xs text-slate">−{o.savings}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {r.diagnostics.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {r.diagnostics.map((d) => <span key={d.id} className="pill pill-neutral" title={d.title}>{d.title}: <b className="font-medium text-iris">{d.value}</b></span>)}
              </div>
            )}
            <p className="text-[11px] text-ash">Tested {new Date(r.fetchedAt).toLocaleString()} · Data from Google PageSpeed Insights.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
