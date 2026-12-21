import { BookOpen, Check, Clock, Minus, Save, Sparkles, Type, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { analyzeContent } from '../../lib/text'
import { store } from '../../lib/storage'
import { Meter, ScoreRing } from '../../components/ui'
import { PageHeader } from './AppLayout'
import { AiCta } from '../../components/AiCta'

const SAMPLE_TITLE = 'SEO Audit Checklist: 12 Steps to a Healthier Website'
const SAMPLE = `An SEO audit is the fastest way to find out why a website is not ranking. In this guide, we walk through a practical SEO audit checklist you can finish in an afternoon.

## Why an SEO audit matters

Search engines change constantly. However, most ranking problems come from a short list of fixable issues: missing titles, slow pages, thin content and broken links. A regular audit catches them early.

## Step 1: Check indexability

First, make sure search engines can actually crawl your pages. Look for noindex tags, blocked folders in robots.txt and pages missing from your sitemap.

## Step 2: Review titles and descriptions

Every page needs a unique title under 60 characters and a meta description that invites the click. For example, lead with the benefit and include your main keyword naturally.

## Step 3: Measure speed

Next, test your key templates. Defer heavy scripts, compress images and lazy-load anything below the fold.`

const KEY = 'rankora:draft'

export default function ContentOptimizer() {
  const initial = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } })()
  const [title, setTitle] = useState<string>(initial?.title ?? SAMPLE_TITLE)
  const [keyword, setKeyword] = useState<string>(initial?.keyword ?? 'seo audit')
  const [text, setText] = useState<string>(initial?.text ?? SAMPLE)
  const [saved, setSaved] = useState(false)
  const dText = useDeferredValue(text)
  const r = useMemo(() => analyzeContent(dText, keyword, title), [dText, keyword, title])

  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(KEY, JSON.stringify({ title, keyword, text })), 400)
    return () => clearTimeout(t)
  }, [title, keyword, text])

  const save = () => {
    store.saveDraft({ title: title || 'Untitled draft', keyword, score: r.score, words: r.words })
    setSaved(true); setTimeout(() => setSaved(false), 1600)
  }

  return (
    <>
      <PageHeader
        title="Content Optimizer"
        sub="Write or paste your draft. The score updates live as you type. Use ## for subheadings."
        actions={<>
          <button onClick={() => { setTitle(''); setText(''); setKeyword('') }} className="btn btn-quiet btn-sm">Clear</button>
          <button onClick={save} className="btn btn-primary btn-sm"><Save size={15} />{saved ? 'Saved to reports' : 'Save draft'}</button>
        </>}
      />
      <AiCta className="mb-5" title="Need a better title or a full outline?" sub="AI writes click-worthy titles and meta descriptions from your draft, or a complete content brief for your keyword." label="Titles & meta with AI"
        launch={{ tool: 'meta', title, keyword, content: text.slice(0, 8000) }} />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="card-line overflow-hidden">
          <div className="grid gap-3 border-b border-mist p-4 md:grid-cols-[1fr_220px]">
            <div>
              <label className="label" htmlFor="co-title">Page title</label>
              <input id="co-title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Your headline / SEO title" />
            </div>
            <div>
              <label className="label" htmlFor="co-kw">Target keyword</label>
              <input id="co-kw" value={keyword} onChange={(e) => setKeyword(e.target.value)} className="input" placeholder="e.g. seo audit" />
            </div>
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Start writing or paste your content here…" aria-label="Content"
            className="scroll-thin block min-h-[560px] w-full resize-y bg-white p-6 font-sans text-[15px] leading-7 text-charcoal outline-none placeholder:text-ash" />
          <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-mist bg-paper px-5 py-3 text-xs text-slate">
            <span><b className="text-iris">{r.words}</b> words</span>
            <span><b className="text-iris">{r.sentences}</b> sentences</span>
            <span><b className="text-iris">{r.paragraphs}</b> paragraphs</span>
            <span><b className="text-iris">{r.headings}</b> headings</span>
            <span><b className="text-iris">{r.chars}</b> characters</span>
          </div>
        </div>

        <div className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <div className="card-line flex items-center gap-5 p-5">
            <ScoreRing score={r.score} size={120} stroke={11} />
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center gap-2 text-slate"><BookOpen size={15} className="text-ash" />Readability <b className="text-iris">{r.flesch}</b></div>
              <div className="flex items-center gap-2 text-slate"><Clock size={15} className="text-ash" />{r.readingMin} min read</div>
              <div className="flex items-center gap-2 text-slate"><Type size={15} className="text-ash" />{r.avgSentence} words / sentence</div>
              <div className="flex items-center gap-2 text-slate"><Sparkles size={15} className="text-ash" />Keyword {r.kwCount}× · {r.kwDensity}%</div>
            </div>
          </div>

          <div className="card-line p-5">
            <h3 className="text-[18px]">Optimization checklist</h3>
            <ul className="mt-4 space-y-3">
              {r.checks.map((c) => (
                <li key={c.label} className="flex items-start gap-3">
                  <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${c.ok === null ? 'bg-paper text-ash' : c.ok ? 'bg-[#e6f6ef] text-good' : 'bg-[#fbe7ea] text-bad'}`}>
                    {c.ok === null ? <Minus size={11} /> : c.ok ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={3} />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-iris">{c.label}</div>
                    <div className="text-xs text-slate">{c.detail}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-line p-5">
            <h3 className="text-[18px]">Readability</h3>
            <div className="mt-3 flex items-center justify-between text-xs text-slate"><span>{r.grade}</span><span>{r.flesch}/100</span></div>
            <Meter value={r.flesch} className="mt-2" />
            <h3 className="mt-6 text-[18px]">Most used terms</h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {r.topTerms.map((t) => <span key={t.term} className={`pill ${keyword.toLowerCase().includes(t.term) ? 'pill-accent' : 'pill-neutral'}`}>{t.term} · {t.count}</span>)}
              {!r.topTerms.length && <span className="text-sm text-ash">Start writing to see term usage.</span>}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
