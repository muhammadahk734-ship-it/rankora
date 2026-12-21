import { ArrowDownUp, ArrowRight, BarChart3, Bookmark, BookmarkCheck, Box, Copy, Download, HelpCircle, Layers, Search, Sparkles, Table2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChartCard, DifficultyChart, IntentChart, KdGauge, OpportunityMap } from '../../components/KeywordCharts'
import { useNearView } from '../../components/motion'
import { estVolume, fmtVol, quickWins } from '../../lib/kw'
import { STATIC, api, type Intent, type KeywordIdea, type KeywordReport } from '../../lib/api'
import { store, useStore } from '../../lib/storage'
import { Empty, Meter, StatCard, difficultyColor, difficultyLabel } from '../../components/ui'
import { PageHeader } from './AppLayout'
import { AiCta } from '../../components/AiCta'
import { LimitNotice } from '../../components/PlanUI'
import { usePlan } from '../../lib/plan'

type SortKey = 'opportunity' | 'interest' | 'difficulty' | 'keyword' | 'words' | 'volume'
const Keyword3D = lazy(() => import('../../components/Keyword3D'))
const INTENTS: (Intent | 'All')[] = ['All', 'Informational', 'Commercial', 'Transactional', 'Navigational']
const intentCls: Record<Intent, string> = {
  Informational: 'bg-mistv text-amethyst', Commercial: 'bg-[#f3e8ff] text-[#7a2fc2]',
  Transactional: 'bg-[#e6f6ef] text-good', Navigational: 'bg-paper text-slate',
}
const COUNTRIES = [['us', 'United States'], ['gb', 'United Kingdom'], ['ca', 'Canada'], ['au', 'Australia'], ['in', 'India'], ['de', 'Germany'], ['fr', 'France'], ['es', 'Spain'], ['ae', 'UAE'], ['pk', 'Pakistan']]

function toCSV(rows: KeywordIdea[]) {
  const head = 'keyword,intent,words,est_monthly_volume,interest,difficulty,opportunity'
  return [head, ...rows.map((r) => `"${r.keyword.replace(/"/g, '""')}",${r.intent},${r.words},${estVolume(r)},${r.interest},${r.difficulty},${r.opportunity}`)].join('\n')
}

export default function KeywordResearch() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [gl, setGl] = useState('us')
  const [data, setData] = useState<KeywordReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [intent, setIntent] = useState<Intent | 'All'>('All')
  const [filter, setFilter] = useState('')
  const [maxKd, setMaxKd] = useState(100)
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'opportunity', dir: -1 })
  const [copied, setCopied] = useState(false)
  const [view, setView] = useState<'charts' | 'table'>('charts')
  const saved = useStore((s) => s.keywords)
  const plan = usePlan()
  const [limited, setLimited] = useState(false)
  const [hidden, setHidden] = useState(0)
  const savedSet = useMemo(() => new Set(saved.map((s) => s.keyword)), [saved])

  const run = async (seed: string) => {
    if (!seed.trim()) return
    if (!plan.canUse('keywords')) { setLimited(true); return }
    setLoading(true); setError(''); setLimited(false)
    try {
      const r = await api.keywords(seed, 'en', gl)
      plan.consume('keywords')
      setHidden(Math.max(0, r.ideas.length - plan.ideas))
      setData({ ...r, ideas: r.ideas.slice(0, plan.ideas) }); setParams({ q: seed }, { replace: true })
    } catch (e: any) { if (e.code === 'limit') setLimited(true); else setError(e.message) } finally { setLoading(false) }
  }
  const ran = useRef(false)
  useEffect(() => { if (!ran.current && params.get('q')) { ran.current = true; run(params.get('q')!) } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    if (!data) return []
    const f = filter.toLowerCase()
    return data.ideas
      .filter((i) => (intent === 'All' || i.intent === intent) && i.difficulty <= maxKd && (!f || i.keyword.includes(f)))
      .sort((a, b) => {
        const va = sort.k === 'volume' ? estVolume(a) : a[sort.k], vb = sort.k === 'volume' ? estVolume(b) : b[sort.k]
        return (typeof va === 'string' ? (va as string).localeCompare(vb as string) : (va as number) - (vb as number)) * sort.dir
      })
  }, [data, intent, filter, maxKd, sort])

  const stats = useMemo(() => {
    if (!data?.ideas.length) return null
    const ideas = data.ideas
    return {
      total: ideas.length,
      avgKd: Math.round(ideas.reduce((a, i) => a + i.difficulty, 0) / ideas.length),
      easy: ideas.filter((i) => i.difficulty < 30).length,
      volume: ideas.reduce((a, i) => a + estVolume(i), 0),
      wins: ideas.filter(quickWins(ideas).isWin).length,
      questions: data.questions.length,
    }
  }, [data])

  const Th = ({ k, children, className = '' }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <th className={`px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wide text-slate ${className}`}>
      <button onClick={() => setSort((s) => ({ k, dir: s.k === k ? (-s.dir as 1 | -1) : -1 }))} className={`inline-flex items-center gap-1 hover:text-iris ${sort.k === k ? 'text-iris' : ''}`}>
        {children}<ArrowDownUp size={11} className={sort.k === k ? 'opacity-100' : 'opacity-40'} />
      </button>
    </th>
  )

  const submit = (e: FormEvent) => { e.preventDefault(); run(q) }

  return (
    <>
      <PageHeader title="Keyword Research" sub="Expand a seed keyword into real search phrases, then prioritize by intent, difficulty and opportunity." />
      <form onSubmit={submit} className="card mb-6 flex flex-col gap-2 p-2 md:flex-row">
        <label className="flex flex-1 items-center gap-2.5 px-3">
          <Search size={18} className="text-ash" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Enter a seed keyword, e.g. “seo audit”" aria-label="Seed keyword" className="w-full bg-transparent py-3 text-[15px] text-iris outline-none placeholder:text-ash" />
        </label>
        <select value={gl} onChange={(e) => setGl(e.target.value)} aria-label="Country" className="rounded-card border border-mist bg-white px-3 py-3 text-sm text-plum outline-none md:w-44">
          {COUNTRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button disabled={loading || !q.trim()} className="btn btn-primary !py-3">{loading ? 'Researching…' : <>Find keywords <ArrowRight size={16} /></>}</button>
      </form>

      {limited && <div className="mb-6"><LimitNotice feature="keywords" /></div>}
      {data && hidden > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-card bg-mistv px-4 py-3 text-sm text-iris">
          <span className="flex-1">Showing {plan.ideas} of {plan.ideas + hidden} ideas on {plan.label}.</span>
          <Link to="/checkout?plan=pro" className="font-medium text-amethyst hover:underline">Upgrade to see all</Link>
        </div>
      )}
      {error && <div className="mb-6 rounded-card border border-[#f3c4cc] bg-[#fdf1f3] p-4 text-sm text-bad">{error}</div>}
      {!loading && data && <AiCta className="mb-6" title={`Write content that ranks for “${data.seed}”`} sub="AI builds a content brief: title ideas, outline, questions to answer and the right length." label="AI content brief" launch={{ tool: 'brief', keyword: data.seed }} />}

      {loading && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div>
          <div className="skeleton h-96" />
        </div>
      )}

      {!loading && !data && (
        <Empty icon={<Search />} title="Discover what people search for" sub="Try a topic like “coffee grinder”, “crm software” or “seo audit”. You'll get hundreds of ideas grouped by intent." />
      )}

      {!loading && data && stats && (
        <div className="space-y-5">
          {data.source === 'offline' && STATIC && (
            <div className="rounded-card border border-mist bg-white p-3.5 text-sm text-slate">
              Preview mode: ideas are generated in your browser from common search modifiers. On the Rankora server, ideas come from live Google and DuckDuckGo suggestions.
            </div>
          )}
          {data.source === 'offline' && !STATIC && (
            <div className="rounded-card border border-[#f1dfb5] bg-[#fdf8ec] p-3.5 text-sm text-warnc">
              Live suggestion sources were unreachable from the server, so these ideas were generated from common modifier patterns. Results will be richer when the server can reach Google or DuckDuckGo suggestions.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard icon={<Layers size={16} />} label="Ideas found" value={stats.total} hint={`Source: ${data.source}`} />
            <StatCard icon={<BarChart3 size={16} />} label="Est. searches / mo" value={fmtVol(stats.volume)} hint="All ideas combined" />
            <StatCard icon={<ArrowDownUp size={16} />} label="Avg. difficulty" value={stats.avgKd} hint={difficultyLabel(stats.avgKd)} />
            <StatCard icon={<Sparkles size={16} />} label="Quick wins" value={stats.wins} hint="Low KD, above-median volume" />
          </div>

          <div className="flex items-center justify-between">
            <div className="inline-flex rounded-pill bg-white p-1 ring-1 ring-mist">
              {([['charts', 'Charts', BarChart3], ['table', 'Table only', Table2]] as const).map(([v, l, I]) => (
                <button key={v} onClick={() => setView(v)} className={`flex items-center gap-1.5 rounded-pill px-4 py-1.5 text-sm font-medium transition ${view === v ? 'bg-iris text-white' : 'text-plum hover:bg-mistv'}`}><I size={14} />{l}</button>
              ))}
            </div>
            <span className="hidden text-xs text-ash sm:block">Charts follow your intent, KD and text filters below.</span>
          </div>

          {view === 'charts' && (
            <div className="space-y-5">
              <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
                <ChartCard title="3D keyword landscape" sub="Height = est. monthly searches · left→right = difficulty · rows = search intent. Drag to rotate, hover a bar."
                  legend={<span className="pill pill-accent"><Box size={12} />Top 70 by volume</span>}>
                  <Landscape ideas={rows} />
                </ChartCard>
                <div className="space-y-5">
                  <ChartCard title="Overall difficulty"><KdGauge value={stats.avgKd} /></ChartCard>
                  <IntentChart ideas={data.ideas} />
                </div>
              </div>
              {rows.length > 0 && (
                <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
                  <OpportunityMap ideas={rows} />
                  <DifficultyChart ideas={rows} />
                </div>
              )}
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
            <div className="card-line overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 border-b border-mist p-4">
                <div className="flex flex-wrap gap-1">
                  {INTENTS.map((i) => (
                    <button key={i} onClick={() => setIntent(i)} className={`rounded-pill px-3 py-1.5 text-xs font-medium transition ${intent === i ? 'bg-iris text-white' : 'bg-paper text-slate hover:bg-mistv'}`}>{i}</button>
                  ))}
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate">Max KD
                    <input type="range" min={10} max={100} value={maxKd} onChange={(e) => setMaxKd(+e.target.value)} className="w-24 accent-[#3e0079]" />
                    <b className="w-6 text-iris">{maxKd}</b>
                  </label>
                  <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter…" className="input !w-36 !py-1.5" />
                  <button title="Copy keywords" onClick={() => { navigator.clipboard.writeText(rows.map((r) => r.keyword).join('\n')); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="btn btn-quiet btn-sm !px-3"><Copy size={14} />{copied ? 'Copied' : ''}</button>
                  {!STATIC && <button title="Export CSV" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCSV(rows)], { type: 'text/csv' })); a.download = `keywords-${data.seed.replace(/\s+/g, '-')}.csv`; a.click() }} className="btn btn-quiet btn-sm !px-3"><Download size={14} />CSV</button>}
                </div>
              </div>
              <div className="scroll-thin max-h-[640px] overflow-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="sticky top-0 z-10 border-b border-mist bg-white">
                    <tr>
                      <th className="w-10" />
                      <Th k="keyword">Keyword</Th>
                      <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-wide text-slate">Intent</th>
                      <Th k="volume" className="w-28">Volume</Th>
                      <Th k="interest" className="w-32">Interest</Th>
                      <Th k="difficulty" className="w-36">Difficulty</Th>
                      <Th k="opportunity" className="w-28">Opportunity</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const on = savedSet.has(r.keyword)
                      return (
                        <tr key={r.keyword} className={`border-b border-mist last:border-0 ${i % 2 ? 'bg-paper' : 'bg-white'} hover:bg-mistv/50`}>
                          <td className="pl-3">
                            <button aria-label={on ? 'Remove from saved' : 'Save keyword'} onClick={() => store.toggleKeyword({ keyword: r.keyword, interest: r.interest, difficulty: r.difficulty, intent: r.intent })}
                              className={`grid size-7 place-items-center rounded-card ${on ? 'text-amethyst' : 'text-smoke hover:text-amethyst'}`}>
                              {on ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                            </button>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-iris">{r.keyword}</td>
                          <td className="px-4 py-2.5"><span className={`pill ${intentCls[r.intent]}`}>{r.intent}</span></td>
                          <td className="px-4 py-2.5 font-medium text-iris" title="Estimated monthly searches">~{fmtVol(estVolume(r))}</td>
                          <td className="px-4 py-2.5"><div className="flex items-center gap-2"><span className="w-7 text-slate">{r.interest}</span><Meter value={r.interest} /></div></td>
                          <td className="px-4 py-2.5"><span className="inline-flex items-center gap-2 text-slate"><span className="size-2 rounded-full" style={{ background: difficultyColor(r.difficulty) }} /><b className="font-medium text-iris">{r.difficulty}</b><span className="text-xs text-ash">{difficultyLabel(r.difficulty)}</span></span></td>
                          <td className="px-4 py-2.5"><span className="font-display text-[17px] text-iris">{r.opportunity}</span></td>
                        </tr>
                      )
                    })}
                    {rows.length === 0 && <tr><td colSpan={7} className="py-12 text-center text-ash">No keywords match these filters.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-mist px-4 py-2.5 text-xs text-ash">Showing {rows.length} of {data.ideas.length}. Volume is an estimated monthly search count; interest, difficulty and opportunity are relative scores (0–100). Exact volumes need a paid data source such as Google Ads.</div>
            </div>

            <div className="space-y-5">
              <div className="card-line p-5">
                <h3 className="text-[18px]">Topic clusters</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.clusters.length ? data.clusters.map((c) => (
                    <button key={c.name} onClick={() => setFilter(c.name)} className="pill pill-accent hover:bg-lavender/40">{c.name} <span className="text-amethyst/60">{c.count}</span></button>
                  )) : <span className="text-sm text-ash">Not enough data to cluster.</span>}
                  {filter && <button onClick={() => setFilter('')} className="pill pill-neutral">Clear ×</button>}
                </div>
              </div>
              <div className="card-line p-5">
                <h3 className="text-[18px]">Questions people ask</h3>
                <ul className="mt-3 space-y-2">
                  {data.questions.slice(0, 12).map((qq) => (
                    <li key={qq} className="flex items-start gap-2 text-sm text-charcoal"><HelpCircle size={14} className="mt-0.5 shrink-0 text-amethyst" />{qq}</li>
                  ))}
                  {data.questions.length === 0 && <li className="text-sm text-ash">No question phrases found.</li>}
                </ul>
              </div>
              <div className="card-line p-5">
                <h3 className="text-[18px]">Saved <span className="font-sans text-sm text-ash">({saved.length})</span></h3>
                <ul className="mt-3 space-y-1.5">
                  {saved.slice(0, 8).map((s) => <li key={s.keyword} className="truncate text-sm text-plum">• {s.keyword}</li>)}
                  {saved.length === 0 && <li className="text-sm text-ash">Bookmark keywords to build a target list.</li>}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Landscape({ ideas }: { ideas: KeywordIdea[] }) {
  const { ref, near, visible } = useNearView<HTMLDivElement>()
  return (
    <div ref={ref} className="relative h-[380px] overflow-hidden rounded-card bg-gradient-to-b from-white to-mistv/60 md:h-[440px]">
      {near && ideas.length > 0 && <Suspense fallback={<div className="skeleton absolute inset-0" />}><Keyword3D ideas={ideas} active={visible} /></Suspense>}
      {ideas.length === 0 && <div className="grid h-full place-items-center text-sm text-ash">No keywords match these filters.</div>}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-card bg-white/85 px-3 py-2 text-[11px] text-slate backdrop-blur">
        {([['Easy', 0], ['Possible', 30], ['Hard', 55], ['Very hard', 75]] as const).map(([l, v]) => (
          <span key={l} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: difficultyColor(v) }} />{l}</span>
        ))}
      </div>
    </div>
  )
}
