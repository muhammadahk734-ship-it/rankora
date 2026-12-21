import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Bot, Check, Copy, Download, FileText, Gauge, KeyRound, Lightbulb, Loader2, PenLine, RotateCcw, Save, Sparkles, Square, Wrench } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Markdown from '../../components/Markdown'
import { LimitNotice } from '../../components/PlanUI'
import { auditContext, downloadText, keywordsContext, rankContext, streamAi, type AiTask, type ChatMessage } from '../../lib/ai'
import { STATIC } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { usePlan } from '../../lib/plan'
import { store, useStore } from '../../lib/storage'
import { PageHeader } from './AppLayout'

type Tool = Exclude<AiTask, 'chat'>
interface Msg { id: string; role: 'user' | 'assistant'; text: string; kind?: AiTask; title?: string; error?: string; streaming?: boolean; saved?: boolean }
export interface AiLaunch { tool?: Tool; auditId?: string; keyword?: string; intent?: string; title?: string; content?: string; prompt?: string }

const TOOLS: { id: Tool; label: string; sub: string; icon: typeof Bot }[] = [
  { id: 'report', label: 'Full SEO report', sub: 'Summary, scorecard, top fixes and a 30-day plan from your data.', icon: FileText },
  { id: 'fixes', label: 'Fix my page', sub: 'Every audit issue explained, with copy-paste fixes.', icon: Wrench },
  { id: 'brief', label: 'Content brief', sub: 'Titles, outline, questions and word count for a keyword.', icon: PenLine },
  { id: 'meta', label: 'Titles & meta', sub: 'Click-worthy titles and descriptions for a page.', icon: Lightbulb },
]
const STARTERS = [
  'What should I fix first to rank higher?',
  'Which of my saved keywords should I target first, and why?',
  'Explain my rankings and how to improve them.',
  'Give me 10 blog post ideas for my site.',
]
const uid = () => Math.random().toString(36).slice(2, 10)
const CHAT_KEY = (u?: string) => `rankora:ai:chat:${u || 'guest'}`

function useAiAvailable() {
  const [ok, setOk] = useState<boolean | null>(STATIC ? false : null)
  useEffect(() => {
    if (STATIC) return
    fetch('/api/health').then((r) => r.json()).then((h) => setOk(Boolean(h.ai))).catch(() => setOk(null))
  }, [])
  return ok
}

export default function AiAssistant() {
  const { user } = useAuth()
  const plan = usePlan()
  const nav = useNavigate()
  const loc = useLocation()
  const available = useAiAvailable()
  const audits = useStore((s) => s.audits)
  const keywords = useStore((s) => s.keywords)
  const rank = useStore((s) => s.rank)

  const [msgs, setMsgs] = useState<Msg[]>(() => { try { return JSON.parse(sessionStorage.getItem(CHAT_KEY(user?.id)) || '[]') } catch { return [] } })
  const [input, setInput] = useState('')
  const [tool, setTool] = useState<Tool | null>(null)
  const [limited, setLimited] = useState(false)
  const [busy, setBusy] = useState(false)
  const [useData, setUseData] = useState({ audit: true, keywords: true, ranks: true })
  const abort = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  // tool form fields
  const [auditId, setAuditId] = useState(audits[0]?.id || '')
  const [site, setSite] = useState(audits[0]?.host || rank.domain || '')
  const [audience, setAudience] = useState('')
  const [kw, setKw] = useState(keywords[0]?.keyword || '')
  const [metaTitle, setMetaTitle] = useState('')
  const [metaKw, setMetaKw] = useState('')
  const [metaText, setMetaText] = useState('')

  useEffect(() => { try { sessionStorage.setItem(CHAT_KEY(user?.id), JSON.stringify(msgs.filter((m) => !m.streaming).slice(-40))) } catch { /* full */ } }, [msgs, user?.id])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs.length, busy])
  useEffect(() => () => abort.current?.abort(), [])

  const audit = audits.find((a) => a.id === auditId) || audits[0]
  const dataContext = () => [
    useData.audit && audits[0] ? auditContext(audits[0], 25) : '',
    useData.keywords ? keywordsContext(keywords, 30) : '',
    useData.ranks ? rankContext(rank, 30) : '',
  ].filter(Boolean).join('\n\n')

  async function run(kind: AiTask, label: string, body: { messages?: ChatMessage[]; context?: string; input?: Record<string, string> }, title?: string, history?: Msg[]) {
    if (busy) return
    if (!plan.canUse('ai')) { setLimited(true); return }
    setLimited(false)
    const user: Msg = { id: uid(), role: 'user', text: label, kind }
    const ans: Msg = { id: uid(), role: 'assistant', text: '', kind, title, streaming: true }
    setMsgs((m) => [...(history ?? m), user, ans])
    setBusy(true)
    const ctrl = new AbortController(); abort.current = ctrl
    const patch = (p: Partial<Msg>) => setMsgs((m) => m.map((x) => (x.id === ans.id ? { ...x, ...p } : x)))
    try {
      await streamAi({ task: kind, ...body }, (text) => patch({ text }), ctrl.signal)
      plan.consume('ai')
      patch({ streaming: false })
    } catch (e: any) {
      if (e?.name === 'AbortError') { patch({ streaming: false, error: 'Stopped.' }); plan.consume('ai') }
      else if (e?.code === 'limit') { setLimited(true); setMsgs((m) => m.filter((x) => x.id !== ans.id && x.id !== user.id)) }
      else { if (e?.code === 'ai_partial') plan.consume('ai'); patch({ streaming: false, error: e?.message || 'Something went wrong.' }) }
    } finally { setBusy(false); abort.current = null }
  }

  const ask = (q: string, history?: Msg[]) => {
    const text = q.trim()
    if (!text) return
    setInput('')
    const base = history ?? msgs
    const convo: ChatMessage[] = [...base.filter((m) => m.text && !m.error).map((m) => ({ role: m.role, text: m.text })), { role: 'user', text }]
    run('chat', text, { messages: convo, context: dataContext() }, undefined, history)
  }

  const runTool = (t: Tool, o: AiLaunch = {}) => {
    setTool(null)
    if (t === 'report') {
      const a = o.auditId ? audits.find((x) => x.id === o.auditId) : audit
      const ctx = [a ? auditContext(a) : '', keywordsContext(keywords), rankContext(rank)].filter(Boolean).join('\n\n')
      const name = site || a?.host || 'my website'
      return run('report', `Write a full SEO report for ${name}`, { context: ctx, input: { site: name, audience } }, `SEO report — ${name}`)
    }
    if (t === 'fixes') {
      const a = (o.auditId && audits.find((x) => x.id === o.auditId)) || audit
      if (!a) return
      return run('fixes', `Explain and fix the issues on ${a.url}`, { context: auditContext(a) }, `Fix plan — ${a.host}`)
    }
    if (t === 'brief') {
      const k = (o.keyword ?? kw).trim()
      if (!k) return
      const saved = keywords.find((x) => x.keyword === k)
      const related = keywords.filter((x) => x.keyword !== k && x.keyword.split(' ').some((w) => w.length > 3 && k.includes(w))).slice(0, 25)
      return run('brief', `Create a content brief for “${k}”`, { context: keywordsContext(related), input: { keyword: k, intent: o.intent || saved?.intent || '' } }, `Content brief — ${k}`)
    }
    const title = o.title ?? metaTitle
    const k = o.keyword ?? metaKw
    const content = o.content ?? metaText
    return run('meta', `Suggest titles and meta descriptions${k ? ` for “${k}”` : ''}`, { context: content, input: { title, keyword: k } }, `Titles & meta${k ? ` — ${k}` : ''}`)
  }

  // Launched from another page (e.g. “Fix with AI” on an audit)
  const launched = useRef(false)
  useEffect(() => {
    const s = loc.state as AiLaunch | null
    if (launched.current || !s || available === null) return
    launched.current = true
    nav(loc.pathname, { replace: true, state: null })
    if (!available) return
    if (s.prompt) ask(s.prompt)
    else if (s.tool) runTool(s.tool, s)
  }, [available]) // eslint-disable-line react-hooks/exhaustive-deps

  const openTool = (t: Tool) => {
    if (t === 'meta' && !metaText) {
      try { const d = JSON.parse(localStorage.getItem('rankora:draft') || 'null'); if (d) { setMetaTitle(d.title || ''); setMetaKw(d.keyword || ''); setMetaText(d.text || '') } } catch { /* none */ }
    }
    setTool(tool === t ? null : t)
  }

  const canRun = useMemo(() => ({
    report: Boolean(audits.length || keywords.length || rank.keywords.length),
    fixes: Boolean(audits.length),
    brief: Boolean(kw.trim()),
    meta: Boolean(metaTitle.trim() || metaText.trim()),
  }), [audits.length, keywords.length, rank.keywords.length, kw, metaTitle, metaText])

  const regenerate = () => {
    const i = msgs.map((m) => m.role).lastIndexOf('user')
    if (i < 0 || busy) return
    const last = msgs[i]
    if (last.kind === 'chat' || !last.kind) ask(last.text, msgs.slice(0, i))
  }

  const hasData = Boolean(audits.length || keywords.length || rank.keywords.length)
  const left = plan.left('ai')

  return (
    <>
      <PageHeader
        title="AI Assistant"
        sub="Your SEO strategist, powered by Google Gemini. It reads your audits, keywords and rankings, then writes reports, fixes and content plans."
        actions={msgs.length > 0 && <button onClick={() => { abort.current?.abort(); setMsgs([]) }} className="btn btn-quiet btn-sm"><RotateCcw size={14} />New chat</button>}
      />

      {available === false && (
        <div className="card-line mb-5 flex flex-wrap items-start gap-4 p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-card bg-mistv text-amethyst"><KeyRound size={20} /></span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[18px]">{STATIC ? 'AI runs on the Rankora server' : 'Turn on AI with a free Gemini key'}</h3>
            <p className="mt-1 text-sm text-slate">{STATIC
              ? 'This preview has no server. Open the live app to use the AI Assistant.'
              : <>Get a free key at <b>aistudio.google.com</b> → <b>Get API key</b>, then add <code className="rounded bg-mistv px-1.5 py-0.5 text-[13px]">GEMINI_API_KEY</code> in Vercel → Settings → Environment Variables and redeploy.</>}</p>
          </div>
        </div>
      )}
      {limited && <div className="mb-5"><LimitNotice feature="ai" /></div>}

      {/* Tools */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TOOLS.map((t) => (
          <button key={t.id} onClick={() => openTool(t.id)} disabled={available === false}
            className={`card-line group flex items-start gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-50 ${tool === t.id ? 'ring-2 ring-amethyst/40' : ''}`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-card bg-gradient-to-br from-violet to-amethyst text-white shadow-sm"><t.icon size={18} /></span>
            <span className="min-w-0"><span className="block font-semibold text-iris">{t.label}</span><span className="mt-0.5 block text-[13px] leading-snug text-slate">{t.sub}</span></span>
          </button>
        ))}
      </div>

      <AnimatePresence initial={false}>
        {tool && (
          <motion.div key={tool} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <form onSubmit={(e) => { e.preventDefault(); if (canRun[tool]) runTool(tool) }} className="card-line mt-3 space-y-3 p-5">
              {tool === 'report' && (<>
                {!canRun.report && <NeedData what="an audit, saved keywords or tracked rankings" />}
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="Website or brand"><input className="input" value={site} onChange={(e) => setSite(e.target.value)} placeholder="example.com" /></Field>
                  <Field label="Audit to include">
                    <select className="input" value={audit?.id || ''} onChange={(e) => setAuditId(e.target.value)}>
                      {!audits.length && <option value="">No audits yet</option>}
                      {audits.map((a) => <option key={a.id} value={a.id}>{a.host} · {a.score}/100 · {new Date(a.at).toLocaleDateString()}</option>)}
                    </select>
                  </Field>
                  <Field label="Written for (optional)"><input className="input" value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="a client, my manager…" /></Field>
                </div>
                <p className="text-[13px] text-slate">Includes {[audit && 'the audit', keywords.length && `${keywords.length} saved keywords`, rank.keywords.length && `${rank.keywords.length} tracked rankings`].filter(Boolean).join(', ') || 'nothing yet'}.</p>
              </>)}
              {tool === 'fixes' && (!canRun.fixes ? <NeedData what="a site audit" link="/app/audit" /> : (
                <Field label="Audit">
                  <select className="input" value={audit?.id || ''} onChange={(e) => setAuditId(e.target.value)}>
                    {audits.map((a) => <option key={a.id} value={a.id}>{a.url} · {a.score}/100</option>)}
                  </select>
                </Field>
              ))}
              {tool === 'brief' && (
                <Field label="Keyword">
                  <input className="input" list="ai-kw" value={kw} onChange={(e) => setKw(e.target.value)} placeholder="e.g. best running shoes for flat feet" />
                  <datalist id="ai-kw">{keywords.slice(0, 50).map((k) => <option key={k.keyword} value={k.keyword} />)}</datalist>
                </Field>
              )}
              {tool === 'meta' && (<>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Current title"><input className="input" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Your page title" /></Field>
                  <Field label="Target keyword"><input className="input" value={metaKw} onChange={(e) => setMetaKw(e.target.value)} placeholder="main keyword" /></Field>
                </div>
                <Field label="Page content (optional, helps a lot)"><textarea className="input min-h-28" value={metaText} onChange={(e) => setMetaText(e.target.value)} placeholder="Paste the page text…" /></Field>
              </>)}
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setTool(null)} className="btn btn-quiet btn-sm">Cancel</button>
                <button disabled={!canRun[tool] || busy} className="btn btn-primary btn-sm"><Sparkles size={15} />Generate</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Conversation */}
      <div className="card-line mt-5 flex min-h-[460px] flex-col overflow-hidden">
        <div className="flex-1 space-y-5 p-5 md:p-7">
          {!msgs.length && (
            <div className="mx-auto max-w-xl py-8 text-center">
              <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-violet to-amethyst text-white shadow-lg shadow-violet/30"><Bot size={30} /></motion.div>
              <h2 className="mt-5 text-[24px]">Ask anything about your SEO</h2>
              <p className="mt-2 text-sm text-slate">{hasData ? 'I can see your latest audit, saved keywords and rankings.' : 'Run an audit or save keywords and I’ll use them in my answers.'}</p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {STARTERS.map((s) => <button key={s} disabled={available === false} onClick={() => ask(s)} className="rounded-card border border-mist bg-paper px-4 py-3 text-left text-sm text-plum transition hover:border-violet/50 hover:bg-mistv disabled:opacity-50">{s}</button>)}
              </div>
            </div>
          )}
          {msgs.map((m) => <Bubble key={m.id} m={m} onSave={() => { store.saveAiReport({ title: m.title || m.text.split('\n')[0].replace(/^#+\s*/, '').slice(0, 80) || 'AI answer', kind: m.kind || 'chat', text: m.text }); setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, saved: true } : x))) }} />)}
          <div ref={endRef} />
        </div>

        <div className="border-t border-mist bg-paper/60 p-3 md:p-4">
          <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-slate">
            <span className="mr-1">Use my data:</span>
            {([['audit', 'Latest audit', audits.length], ['keywords', 'Saved keywords', keywords.length], ['ranks', 'Rankings', rank.keywords.length]] as const).map(([k, label, n]) => (
              <button key={k} type="button" disabled={!n} onClick={() => setUseData((u) => ({ ...u, [k]: !u[k] }))}
                className={`pill transition disabled:opacity-40 ${useData[k] && n ? 'bg-mistv text-amethyst' : 'bg-white text-ash'}`}>{useData[k] && n ? <Check size={12} /> : null}{label}{n ? ` (${n})` : ''}</button>
            ))}
            {isFinite(left) && <span className="ml-auto">{left} AI request{left === 1 ? '' : 's'} left today</span>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(input) }} className="flex items-end gap-2">
            <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} disabled={available === false}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input) } }}
              placeholder="Ask about rankings, keywords, content, technical SEO…" aria-label="Message the AI"
              className="input max-h-40 min-h-[48px] flex-1 resize-none py-3" />
            {busy
              ? <button type="button" onClick={() => abort.current?.abort()} className="btn btn-quiet h-12 w-12 shrink-0 p-0" aria-label="Stop"><Square size={16} /></button>
              : <button disabled={!input.trim() || available === false} className="btn btn-primary h-12 w-12 shrink-0 p-0" aria-label="Send"><ArrowUp size={18} /></button>}
          </form>
          {msgs.some((m) => m.role === 'assistant' && !m.streaming && (!m.kind || m.kind === 'chat')) && !busy && (
            <button onClick={regenerate} className="mt-2 text-xs text-slate hover:text-amethyst"><RotateCcw size={11} className="mr-1 inline" />Regenerate last answer</button>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-ash">AI can make mistakes. Check important changes before publishing.</p>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-plum">{label}</span>{children}</label>
}

function NeedData({ what, link = '/app/audit' }: { what: string; link?: string }) {
  return <p className="rounded-card bg-mistv px-4 py-3 text-sm text-plum">This needs {what}. <Link to={link} className="font-semibold text-amethyst underline">Run one now</Link>, then come back.</p>
}

function Bubble({ m, onSave }: { m: Msg; onSave: () => void }) {
  const [copied, setCopied] = useState(false)
  if (m.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-iris px-4 py-2.5 text-[15px] text-white">{m.text}</div>
      </motion.div>
    )
  }
  const isDoc = m.kind && m.kind !== 'chat'
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
      <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet to-amethyst text-white"><Bot size={16} /></span>
      <div className={`min-w-0 flex-1 ${isDoc ? 'rounded-card border border-mist bg-white p-5 shadow-sm' : ''}`}>
        {isDoc && m.title && <div className="mb-3 flex items-center gap-2 border-b border-mist pb-3 text-xs font-semibold uppercase tracking-wide text-amethyst"><Gauge size={14} />{m.title}</div>}
        {m.text ? <Markdown text={m.text} /> : m.streaming && <div className="flex items-center gap-2 py-1 text-sm text-slate"><Loader2 size={16} className="animate-spin text-amethyst" />{isDoc ? 'Writing your document…' : 'Thinking…'}</div>}
        {m.streaming && m.text && <span className="ml-0.5 inline-block h-4 w-2 animate-pulse rounded-sm bg-amethyst/60 align-middle" />}
        {m.error && <p className="mt-2 rounded-card bg-bad/10 px-3 py-2 text-sm text-bad" role="alert">{m.error}</p>}
        {!m.streaming && m.text && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button onClick={() => { navigator.clipboard.writeText(m.text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {}) }} className="btn btn-quiet btn-sm">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</button>
            <button onClick={() => downloadText(`${(m.title || 'rankora-ai').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.md`, m.text)} className="btn btn-quiet btn-sm"><Download size={14} />Download</button>
            <button onClick={onSave} disabled={m.saved} className="btn btn-quiet btn-sm"><Save size={14} />{m.saved ? 'Saved to Reports' : 'Save to Reports'}</button>
          </div>
        )}
      </div>
    </motion.div>
  )
}
