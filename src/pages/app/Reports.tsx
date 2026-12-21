import { BarChart3, Bot, ChevronDown, Copy, Download, FileText, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { STATIC } from '../../lib/api'
import { Link } from 'react-router-dom'
import { store, useStore } from '../../lib/storage'
import { Empty, Meter, difficultyColor, scoreColor } from '../../components/ui'
import { PageHeader } from './AppLayout'
import Markdown from '../../components/Markdown'
import { AiCta } from '../../components/AiCta'
import { downloadText } from '../../lib/ai'
import type { AiReportRecord } from '../../lib/storage'

const CATS = ['Meta', 'Content', 'Technical', 'Links', 'Social', 'Performance'] as const

export default function Reports() {
  const audits = useStore((s) => s.audits)
  const keywords = useStore((s) => s.keywords)
  const drafts = useStore((s) => s.drafts)
  const aiReports = useStore((s) => s.aiReports || [])
  const [arm, setArm] = useState(false)
  const [copied, setCopied] = useState(false)
  const exportKw = () => {
    const csv = ['keyword,intent,interest,difficulty,saved_at', ...keywords.map((k) => `"${k.keyword}",${k.intent},${k.interest},${k.difficulty},${k.savedAt}`)].join('\n')
    if (STATIC) { navigator.clipboard.writeText(csv).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {}); return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'rankora-saved-keywords.csv'; a.click()
  }
  const empty = !audits.length && !keywords.length && !drafts.length && !aiReports.length
  return (
    <>
      <PageHeader title="Reports" sub="Everything you've audited, saved and written, plus AI-written SEO reports you can download and share."
        actions={!empty && <button onClick={() => { if (arm) { store.clearAll(); setArm(false) } else { setArm(true); setTimeout(() => setArm(false), 3000) } }} className="btn btn-quiet btn-sm text-bad"><Trash2 size={14} />{arm ? 'Click again to delete everything' : 'Clear all'}</button>} />
      {empty ? (
        <Empty icon={<BarChart3 />} title="No reports yet" sub="Run an audit, bookmark keywords or save a draft and it will show up here." action={<Link to="/app/audit" className="btn btn-primary btn-sm">Run an audit</Link>} />
      ) : (
        <div className="space-y-5">
          <AiCta title="Turn this data into a client-ready SEO report" sub="AI writes an executive summary, scorecard, prioritized fixes and a 30-day plan from your audits, keywords and rankings." label="Generate AI report" launch={{ tool: 'report' }} />
          {aiReports.length > 0 && (
            <div className="card-line overflow-hidden">
              <div className="flex items-center gap-2 border-b border-mist px-5 py-4"><Sparkles size={18} className="text-amethyst" /><h3 className="text-[20px]">AI reports <span className="font-sans text-sm text-ash">({aiReports.length})</span></h3></div>
              <ul>{aiReports.map((r) => <AiReportRow key={r.id} r={r} />)}</ul>
            </div>
          )}
          <div className="card-line overflow-hidden">
            <div className="border-b border-mist px-5 py-4"><h3 className="text-[20px]">Audit history <span className="font-sans text-sm text-ash">({audits.length})</span></h3></div>
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="border-b border-mist">
                  <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-slate">
                    <th className="px-5 py-3">Page</th><th className="px-3 py-3">Score</th>
                    {CATS.map((c) => <th key={c} className="px-3 py-3">{c}</th>)}<th className="px-3 py-3">Date</th><th />
                  </tr>
                </thead>
                <tbody>
                  {audits.map((a, i) => (
                    <tr key={a.id} className={`border-b border-mist last:border-0 ${i % 2 ? 'bg-paper' : ''}`}>
                      <td className="max-w-[260px] px-5 py-3"><Link to={`/app/audit?id=${a.id}`} className="block truncate font-medium text-iris hover:text-amethyst">{a.host}</Link><span className="block truncate text-xs text-ash">{a.url}</span></td>
                      <td className="px-3 py-3"><span className="pill text-white" style={{ background: scoreColor(a.score) }}>{a.score}</span></td>
                      {CATS.map((c) => <td key={c} className="w-24 px-3 py-3"><div className="text-xs text-slate">{a.result.categoryScores[c]}</div><Meter value={a.result.categoryScores[c]} className="mt-1" /></td>)}
                      <td className="px-3 py-3 text-xs text-slate">{new Date(a.at).toLocaleDateString()}</td>
                      <td className="px-3 py-3"><button aria-label="Delete audit" onClick={() => store.removeAudit(a.id)} className="text-smoke hover:text-bad"><Trash2 size={15} /></button></td>
                    </tr>
                  ))}
                  {!audits.length && <tr><td colSpan={10} className="py-8 text-center text-ash">No audits yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <div className="card-line overflow-hidden">
              <div className="flex items-center justify-between border-b border-mist px-5 py-4">
                <h3 className="text-[20px]">Saved keywords <span className="font-sans text-sm text-ash">({keywords.length})</span></h3>
                {keywords.length > 0 && <button onClick={exportKw} className="btn btn-quiet btn-sm">{STATIC ? <><Copy size={14} />{copied ? 'Copied' : 'Copy CSV'}</> : <><Download size={14} />CSV</>}</button>}
              </div>
              <ul>
                {keywords.map((k, i) => (
                  <li key={k.keyword} className={`flex items-center gap-3 border-b border-mist px-5 py-3 text-sm last:border-0 ${i % 2 ? 'bg-paper' : ''}`}>
                    <span className="flex-1 font-medium text-iris">{k.keyword}</span>
                    <span className="pill pill-accent">{k.intent}</span>
                    <span className="flex w-16 items-center gap-1.5 text-xs text-slate"><span className="size-2 rounded-full" style={{ background: difficultyColor(k.difficulty) }} />KD {k.difficulty}</span>
                    <button aria-label="Remove" onClick={() => store.toggleKeyword(k)} className="text-smoke hover:text-bad"><Trash2 size={14} /></button>
                  </li>
                ))}
                {!keywords.length && <li className="py-8 text-center text-sm text-ash">No saved keywords.</li>}
              </ul>
            </div>
            <div className="card-line overflow-hidden">
              <div className="border-b border-mist px-5 py-4"><h3 className="text-[20px]">Content drafts <span className="font-sans text-sm text-ash">({drafts.length})</span></h3></div>
              <ul>
                {drafts.map((d, i) => (
                  <li key={d.id} className={`flex items-center gap-3 border-b border-mist px-5 py-3 text-sm last:border-0 ${i % 2 ? 'bg-paper' : ''}`}>
                    <FileText size={16} className="text-ash" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium text-iris">{d.title}</span><span className="text-xs text-ash">“{d.keyword || 'no keyword'}” · {d.words} words · {new Date(d.at).toLocaleDateString()}</span></span>
                    <span className="pill text-white" style={{ background: scoreColor(d.score) }}>{d.score}</span>
                  </li>
                ))}
                {!drafts.length && <li className="py-8 text-center text-sm text-ash">No saved drafts.</li>}
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function AiReportRow({ r }: { r: AiReportRecord }) {
  const [open, setOpen] = useState(false)
  const file = `${r.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'rankora-ai-report'}.md`
  return (
    <li className="border-b border-mist last:border-0">
      <div className="flex items-center gap-3 px-5 py-3 text-sm">
        <span className="grid size-8 shrink-0 place-items-center rounded-card bg-mistv text-amethyst"><Bot size={16} /></span>
        <button onClick={() => setOpen(!open)} className="min-w-0 flex-1 text-left">
          <span className="block truncate font-medium text-iris">{r.title}</span>
          <span className="text-xs text-ash">{new Date(r.at).toLocaleString()} · {r.text.split(/\s+/).length.toLocaleString()} words</span>
        </button>
        <button onClick={() => setOpen(!open)} className="btn btn-quiet btn-sm">{open ? 'Hide' : 'View'}<ChevronDown size={14} className={`transition ${open ? 'rotate-180' : ''}`} /></button>
        <button aria-label="Download report" onClick={() => downloadText(file, r.text)} className="btn btn-quiet btn-sm"><Download size={14} /></button>
        <button aria-label="Delete report" onClick={() => store.removeAiReport(r.id)} className="text-smoke hover:text-bad"><Trash2 size={15} /></button>
      </div>
      {open && <div className="border-t border-mist bg-paper/50 px-5 py-5 md:px-8"><Markdown text={r.text} /></div>}
    </li>
  )
}
