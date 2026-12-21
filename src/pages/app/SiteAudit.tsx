import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Copy, Clock, Download, FileJson, Globe2, HardDrive, Link2, Printer, RotateCw, Server, Image as ImageIcon, ListTree, Share2, Hash } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { STATIC, api, type AuditResult, type Category, type Severity } from '../../lib/api'
import { store, useStore } from '../../lib/storage'
import { Empty, Meter, ScoreRing, SeverityBadge, SeverityIcon, scoreColor } from '../../components/ui'
import { PageHeader } from './AppLayout'
import { AiCta } from '../../components/AiCta'
import { PageSpeedPanel } from '../../components/PageSpeedPanel'
import { LimitNotice } from '../../components/PlanUI'
import { usePlan } from '../../lib/plan'

const CATS: Category[] = ['Meta', 'Content', 'Technical', 'Links', 'Social', 'Performance']
const STEPS = ['Resolving host', 'Fetching page', 'Parsing HTML', 'Checking robots.txt & sitemap', 'Scoring 27 checks']

function Loading() {
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), 700); return () => clearInterval(t) }, [])
  return (
    <div className="card-line grid gap-8 p-8 md:grid-cols-[auto_1fr] md:items-center">
      <div className="relative mx-auto size-36">
        <div className="absolute inset-0 animate-spin rounded-full border-[10px] border-mistv border-t-violet [animation-duration:1.1s]" />
        <div className="absolute inset-5 grid place-items-center rounded-full bg-mistv"><Globe2 className="text-amethyst" /></div>
      </div>
      <ul className="space-y-3">
        {STEPS.map((s, k) => (
          <li key={s} className={`flex items-center gap-3 text-sm transition ${k <= i ? 'text-iris' : 'text-smoke'}`}>
            <span className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${k < i ? 'bg-good text-white' : k === i ? 'bg-iris text-white' : 'bg-paper text-ash'}`}>{k < i ? '✓' : k + 1}</span>
            {s}{k === i && <span className="text-ash">…</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function download(name: string, data: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function Results({ r, onRerun }: { r: AuditResult; onRerun: () => void }) {
  const [cat, setCat] = useState<Category | 'All'>('All')
  const [sev, setSev] = useState<Severity | 'all'>('all')
  const [copied, setCopied] = useState(false)
  const counts = useMemo(() => ({
    pass: r.checks.filter((c) => c.severity === 'pass').length,
    warn: r.checks.filter((c) => c.severity === 'warn').length,
    fail: r.checks.filter((c) => c.severity === 'fail').length,
    info: r.checks.filter((c) => c.severity === 'info').length,
  }), [r])
  const order: Record<Severity, number> = { fail: 0, warn: 1, info: 2, pass: 3 }
  const list = r.checks
    .filter((c) => (cat === 'All' || c.category === cat) && (sev === 'all' || c.severity === sev))
    .sort((a, b) => order[a.severity] - order[b.severity] || b.weight - a.weight)
  const host = new URL(r.finalUrl).hostname
  const maxTerm = r.page.topTerms[0]?.count || 1

  return (
    <div className="space-y-5">
      {/* summary */}
      <div className="card-line grid gap-6 p-6 lg:grid-cols-[auto_1fr_auto] lg:items-center">
        <ScoreRing score={r.score} size={150} stroke={13} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[26px]">{host}</h2>
            {r.status === null ? <span className="pill pill-accent">Pasted HTML</span> : <span className={`pill ${r.status < 300 ? 'bg-[#e6f6ef] text-good' : 'bg-[#fbe7ea] text-bad'}`}>HTTP {r.status}</span>}
          </div>
          <a href={r.finalUrl} target="_blank" rel="noreferrer" className="mt-1 block truncate text-sm text-amethyst hover:underline">{r.finalUrl}</a>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate">
            <span className="flex items-center gap-1.5"><Clock size={15} className="text-ash" />{r.responseMs === null ? 'Not measured' : `${r.responseMs} ms`}</span>
            <span className="flex items-center gap-1.5"><HardDrive size={15} className="text-ash" />{(r.bytes / 1024).toFixed(1)} KB</span>
            <span className="flex items-center gap-1.5"><Hash size={15} className="text-ash" />{r.page.wordCount.toLocaleString()} words</span>
            <span className="flex items-center gap-1.5"><Server size={15} className="text-ash" />{new Date(r.fetchedAt).toLocaleString()}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="pill bg-[#fbe7ea] text-bad">{counts.fail} critical</span>
            <span className="pill bg-[#fcf3df] text-warnc">{counts.warn} warnings</span>
            <span className="pill bg-[#e6f6ef] text-good">{counts.pass} passed</span>
            {counts.info > 0 && <span className="pill pill-accent">{counts.info} notices</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:flex-col print:hidden">
          {r.source !== 'pasted' && <button onClick={onRerun} className="btn btn-quiet btn-sm"><RotateCw size={15} />Re-run</button>}
          {STATIC ? (
            <button onClick={() => navigator.clipboard.writeText(JSON.stringify(r, null, 2)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {})} className="btn btn-quiet btn-sm">{copied ? <><Check size={15} />Copied</> : <><Copy size={15} />Copy JSON</>}</button>
          ) : (<>
            <button onClick={() => window.print()} className="btn btn-quiet btn-sm"><Printer size={15} />Export PDF</button>
            <button onClick={() => download(`rankora-audit-${host}.json`, JSON.stringify(r, null, 2), 'application/json')} className="btn btn-quiet btn-sm"><FileJson size={15} />Export JSON</button>
          </>)}
        </div>
      </div>

      {/* categories */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {CATS.map((c) => (
          <button key={c} onClick={() => setCat(cat === c ? 'All' : c)}
            className={`card-line p-4 text-left transition hover:border-lavender ${cat === c ? '!border-amethyst ring-2 ring-amethyst/15' : ''}`}>
            <div className="flex items-center justify-between text-xs font-medium text-slate"><span>{c}</span><span style={{ color: scoreColor(r.categoryScores[c]) }} className="font-bold">{r.categoryScores[c]}</span></div>
            <Meter value={r.categoryScores[c]} className="mt-3" />
          </button>
        ))}
      </div>

      {r.source !== 'pasted' && !STATIC && <PageSpeedPanel url={r.finalUrl} />}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        {/* checks */}
        <div className="card-line overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist px-5 py-4">
            <h3 className="text-[20px]">{cat === 'All' ? 'All checks' : `${cat} checks`} <span className="font-sans text-sm text-ash">({list.length})</span></h3>
            <div className="flex gap-1 rounded-pill bg-paper p-1 print:hidden">
              {(['all', 'fail', 'warn', 'pass'] as const).map((s) => (
                <button key={s} onClick={() => setSev(s)} className={`rounded-pill px-3 py-1 text-xs font-medium capitalize transition ${sev === s ? 'bg-white text-iris shadow-[var(--shadow-soft)]' : 'text-slate'}`}>
                  {s === 'all' ? 'All' : s === 'fail' ? 'Critical' : s === 'warn' ? 'Warnings' : 'Passed'}
                </button>
              ))}
            </div>
          </div>
          <ul>
            <AnimatePresence initial={false}>
              {list.map((c) => (
                <motion.li layout key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex gap-4 border-b border-mist px-5 py-4 last:border-0 even:bg-paper/60">
                  <SeverityIcon s={c.severity} size={20} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-iris">{c.title}</span>
                      <span className="pill pill-neutral !py-0.5 !text-[10px]">{c.category}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate">{c.advice}</p>
                    {c.value && <code className="mt-2 block truncate rounded-card bg-paper px-2.5 py-1.5 text-xs text-plum ring-1 ring-mist">{c.value}</code>}
                  </div>
                  <div className="hidden sm:block"><SeverityBadge s={c.severity} /></div>
                </motion.li>
              ))}
            </AnimatePresence>
            {list.length === 0 && <li className="px-5 py-10 text-center text-sm text-ash">No checks match this filter.</li>}
          </ul>
        </div>

        {/* details */}
        <div className="space-y-5">
          <div className="card-line p-5">
            <h3 className="mb-3 flex items-center gap-2 text-[18px]"><Globe2 size={17} className="text-amethyst" />Search snippet</h3>
            <div className="rounded-card bg-paper p-4 ring-1 ring-mist">
              <div className="truncate text-xs text-charcoal">{host} › {new URL(r.finalUrl).pathname.split('/').filter(Boolean).join(' › ')}</div>
              <div className="mt-1 line-clamp-1 font-[Arial] text-[18px] text-[#1a0dab]">{r.page.title || 'No title found'}</div>
              <div className="mt-1 line-clamp-2 font-[Arial] text-[13px] text-[#4d5156]">{r.page.description || 'No meta description — Google will pick text from the page.'}</div>
            </div>
          </div>
          <div className="card-line p-5">
            <h3 className="mb-3 flex items-center gap-2 text-[18px]"><Hash size={17} className="text-amethyst" />Top terms</h3>
            {r.page.topTerms.length ? (
              <div className="space-y-2">
                {r.page.topTerms.slice(0, 8).map((t) => (
                  <div key={t.term} className="grid grid-cols-[110px_1fr_60px] items-center gap-3 text-xs">
                    <span className="truncate font-medium text-iris">{t.term}</span>
                    <Meter value={(t.count / maxTerm) * 100} />
                    <span className="text-right text-slate">{t.count} · {t.density}%</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-ash">No text content found.</p>}
          </div>
          <div className="card-line p-5">
            <h3 className="mb-3 flex items-center gap-2 text-[18px]"><ListTree size={17} className="text-amethyst" />Heading outline</h3>
            <div className="scroll-thin max-h-64 space-y-1 overflow-auto pr-1">
              {r.page.headings.length ? r.page.headings.map((h, i) => (
                <div key={i} className="flex items-start gap-2 text-xs" style={{ paddingLeft: (Number(h.tag[1]) - 1) * 14 }}>
                  <span className="mt-px rounded bg-mistv px-1.5 py-0.5 text-[10px] font-bold uppercase text-amethyst">{h.tag}</span>
                  <span className="text-charcoal">{h.text}</span>
                </div>
              )) : <p className="text-sm text-ash">No headings found.</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              [Link2, 'Internal links', r.page.links.internal], [Share2, 'External links', r.page.links.external],
              [ImageIcon, 'Images', r.page.images.total], [ImageIcon, 'Missing alt', r.page.images.missingAlt],
            ].map(([I, l, v]: any) => (
              <div key={l} className="card-line p-4">
                <div className="flex items-center gap-2 text-xs text-slate"><I size={14} className="text-ash" />{l}</div>
                <div className="mt-2 font-display text-[26px] text-iris">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SiteAudit() {
  const [params, setParams] = useSearchParams()
  const audits = useStore((s) => s.audits)
  const [url, setUrl] = useState(params.get('url') || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AuditResult | null>(() => {
    const id = params.get('id')
    return id ? (audits.find((a) => a.id === id)?.result ?? null) : null
  })
  const ran = useRef(false)
  const [mode, setMode] = useState<'url' | 'html'>(STATIC ? 'html' : 'url')
  const [html, setHtml] = useState('')
  const plan = usePlan()
  const [limited, setLimited] = useState(false)

  const run = async (target: string) => {
    if (!target.trim()) return
    if (!plan.canUse('audits')) { setLimited(true); setResult(null); return }
    setLoading(true); setError(''); setResult(null); setLimited(false)
    try {
      const r = await api.audit(target)
      plan.consume('audits')
      setResult(r)
      store.addAudit(r)
      setParams({ url: target }, { replace: true })
    } catch (e: any) {
      if (e.code === 'limit') setLimited(true)
      else setError(e.message)
    } finally {
      setLoading(false)
    }
  }
  const runHtml = async () => {
    if (!html.trim()) return
    if (!plan.canUse('audits')) { setLimited(true); setResult(null); return }
    setLoading(true); setError(''); setResult(null); setLimited(false)
    try {
      await new Promise((res) => setTimeout(res, 600))
      const r = await api.auditHtml(html, url)
      plan.consume('audits')
      setResult(r)
      store.addAudit(r)
    } catch (e: any) {
      setError(e.message || 'Could not analyze that HTML')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    if (!ran.current && !STATIC && params.get('url') && !params.get('id')) { ran.current = true; run(params.get('url')!) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent) => { e.preventDefault(); if (mode === 'url') run(url); else runHtml() }

  return (
    <>
      <PageHeader title="Site Audit" sub="Run a 27-point SEO health check on any public page — meta, content, links, technical, social and performance." />
      <div className="mb-3 flex flex-wrap items-center gap-3 print:hidden">
        <div className="inline-flex gap-1 rounded-pill bg-white p-1 shadow-[var(--shadow-soft)]">
          {([['url', 'Audit a URL'], ['html', 'Paste HTML']] as const).map(([m, l]) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-pill px-4 py-1.5 text-sm font-medium transition ${mode === m ? 'bg-iris text-white' : 'text-plum hover:bg-mistv'}`}>{l}</button>
          ))}
        </div>
        {STATIC && <span className="text-xs text-slate">Preview mode: live URL fetching runs on the Rankora server. Paste a page’s source (View Source → copy) to audit it here.</span>}
      </div>
      <form onSubmit={submit} className="card mb-6 p-2 print:hidden">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="flex flex-1 items-center gap-2.5 px-3">
            <Globe2 size={18} className="text-ash" />
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={mode === 'url' ? 'https://yourwebsite.com/page' : 'Page URL (optional, used for link checks)'} aria-label="URL to audit" className="w-full bg-transparent py-3 text-[15px] text-iris outline-none placeholder:text-ash" />
          </label>
          <button disabled={loading || (mode === 'url' ? !url.trim() : !html.trim())} className="btn btn-primary !py-3">{loading ? 'Analyzing…' : <>Run audit <ArrowRight size={16} /></>}</button>
        </div>
        {mode === 'html' && (
          <div className="mt-2 border-t border-mist px-1 pt-2">
            <textarea value={html} onChange={(e) => setHtml(e.target.value)} rows={7} aria-label="Page HTML" placeholder="Paste the full HTML source of a page here…"
              className="scroll-thin block w-full resize-y rounded-card bg-paper p-3 font-mono text-xs text-plum outline-none ring-1 ring-mist placeholder:text-ash focus:ring-2 focus:ring-amethyst/30" />
            <div className="mt-2 flex justify-between text-xs text-ash">
              <button type="button" onClick={() => { setHtml(SAMPLE_HTML); if (!url) setUrl('https://brightbrew.example/coffee-grinders') }} className="font-medium text-amethyst hover:underline">Load sample page</button>
              <span>{html.length.toLocaleString()} characters</span>
            </div>
          </div>
        )}
      </form>

      {limited && <div className="mb-6"><LimitNotice feature="audits" /></div>}
      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-card border border-[#f3c4cc] bg-[#fdf1f3] p-4 text-sm text-bad">
          <SeverityIcon s="fail" /> <div><b>Audit failed.</b> {error}</div>
        </div>
      )}
      {loading && <Loading />}
      {!loading && result && <AiCta className="mb-5" title="Fix these issues with AI" sub="Get every problem explained in plain English, with copy-paste fixes and rewritten titles." label="Fix with AI"
        launch={{ tool: 'fixes', auditId: audits.find((a) => a.result.fetchedAt === result.fetchedAt && a.result.finalUrl === result.finalUrl)?.id }} />}
      {!loading && result && <Results r={result} onRerun={() => run(result.finalUrl)} />}
      {!loading && !result && (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Empty icon={<Globe2 />} title="Audit your first page" sub="Enter any public URL above. You'll get a weighted score, category breakdown and a prioritized list of fixes." />
          <div className="card-line p-5">
            <h3 className="text-[18px]">Recent audits</h3>
            {audits.length === 0 ? <p className="mt-3 text-sm text-ash">Your audit history will appear here.</p> : (
              <ul className="mt-3 divide-y divide-mist">
                {audits.slice(0, 8).map((a) => (
                  <li key={a.id}>
                    <button onClick={() => { setResult(a.result); setUrl(a.url) }} className="flex w-full items-center gap-3 py-3 text-left">
                      <span className="grid size-9 place-items-center rounded-card text-xs font-bold text-white" style={{ background: scoreColor(a.score) }}>{a.score}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-iris">{a.host}</span><span className="text-xs text-ash">{new Date(a.at).toLocaleString()}</span></span>
                      <Download size={14} className="rotate-[-90deg] text-ash" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  )
}

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Best Coffee Grinders for Home Brewing in 2027 – Buyer's Guide and Reviews</title>
  <link rel="canonical" href="https://brightbrew.example/coffee-grinders">
  <meta property="og:title" content="Best Coffee Grinders for Home Brewing">
  <meta property="og:description" content="Burr vs blade, what to spend and our top picks.">
  <script src="/js/analytics.js"></script>
  <script src="/js/carousel.js"></script>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"Best Coffee Grinders"}</script>
</head>
<body>
  <nav><a href="/">Home</a> <a href="/brewing">Brewing</a> <a href="/beans">Beans</a> <a href="#">Shop</a></nav>
  <h1>The best coffee grinders for home brewing</h1>
  <p>A good grinder matters more than an expensive coffee machine. Fresh, even grounds extract evenly, which means sweeter, clearer coffee in every cup.</p>
  <img src="/img/hero-grinder.jpg">
  <h2>Burr vs blade grinders</h2>
  <p>Blade grinders chop beans unevenly, so some particles over-extract while others under-extract. Burr grinders crush beans between two plates for a consistent size. For pour-over, French press and espresso, a burr grinder is worth it.</p>
  <h2>How much should you spend?</h2>
  <p>Entry-level hand grinders start around fifty dollars and grind well for filter coffee. Electric burr grinders cost more but save time every morning. Espresso needs the finest, most precise adjustment.</p>
  <img src="/img/hand-grinder.jpg" alt="Hand coffee grinder on a wooden counter">
  <img src="/img/burrs.jpg">
  <h3>Our top picks</h3>
  <p>Read our <a href="/reviews/hand-grinders">hand grinder reviews</a> and <a href="/reviews/electric-grinders">electric grinder reviews</a>, or learn more from the <a href="https://sca.coffee" rel="nofollow">Specialty Coffee Association</a>.</p>
</body>
</html>`
