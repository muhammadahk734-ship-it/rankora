import type { AuditRecord, RankProject, SavedKeyword } from './storage'
import { ApiError, STATIC } from './api'
import { authHeaders } from './supabase'
import { latest, change } from './rank'
import type { AiTask, ChatMessage } from '../../server/ai'
export type { AiTask, ChatMessage } from '../../server/ai'

const ERR = '\n\n[[error]]'

/** Streams an AI answer from /api/ai. Calls onText with the full text so far. Resolves with the final text. */
export async function streamAi(
  body: { task: AiTask; messages?: ChatMessage[]; context?: string; input?: Record<string, string> },
  onText: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  if (STATIC) throw new ApiError('AI features run on the Rankora server, so they don’t work in this preview.')
  const r = await fetch('/api/ai', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify(body),
  })
  if (!r.ok || !r.body) {
    let d: any = null
    try { d = await r.json() } catch { /* not json */ }
    const fallback = r.status === 504 ? 'The AI took too long to answer. Try again, or ask for something shorter.' : `AI request failed (${r.status})`
    throw new ApiError(d?.error || fallback, d?.code, d?.feature)
  }
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  let full = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    full += dec.decode(value, { stream: true })
    const cut = full.indexOf(ERR)
    onText(cut >= 0 ? full.slice(0, cut) : full)
  }
  const cut = full.indexOf(ERR)
  if (cut >= 0) {
    onText(full.slice(0, cut))
    throw new ApiError(full.slice(cut + ERR.length) || 'The AI stopped early.', 'ai_partial')
  }
  return full
}

/* ---------- Turning the user's Rankora data into compact text the AI can read ---------- */

export function auditContext(a: AuditRecord, maxChecks = 40) {
  const r = a.result
  const p = r.page
  const issues = r.checks
    .filter((c) => c.severity === 'fail' || c.severity === 'warn')
    .sort((x, y) => (x.severity === y.severity ? y.weight - x.weight : x.severity === 'fail' ? -1 : 1))
    .slice(0, maxChecks)
  return [
    `PAGE AUDIT — ${r.finalUrl} (audited ${new Date(a.at).toDateString()})`,
    `Overall score: ${r.score}/100. Category scores: ${Object.entries(r.categoryScores).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    `HTTP status: ${r.status ?? 'n/a'}; response time: ${r.responseMs ?? 'n/a'} ms; page size: ${Math.round(r.bytes / 1024)} KB.`,
    `Title: "${p.title}" (${p.title.length} chars). Meta description: "${p.description}" (${p.description.length} chars).`,
    `H1: ${p.h1.map((h) => `"${h}"`).join(', ') || 'none'}. Words: ${p.wordCount}. Language: ${p.lang || 'not set'}. Canonical: ${p.canonical || 'none'}.`,
    `Headings: ${p.headings.slice(0, 15).map((h) => `${h.tag}: ${h.text}`).join(' | ') || 'none'}.`,
    `Top terms: ${p.topTerms.slice(0, 10).map((t) => `${t.term} (${t.density}%)`).join(', ')}.`,
    `Images: ${p.images.total}, missing alt: ${p.images.missingAlt}. Links: ${p.links.internal} internal, ${p.links.external} external, ${p.links.empty} empty.`,
    `Structured data: ${p.schemaTypes.join(', ') || 'none'}. robots.txt: ${p.robotsTxt ?? 'unknown'}. sitemap: ${p.sitemap ?? 'unknown'}.`,
    `Issues (${issues.length}):`,
    ...issues.map((c) => `- [${c.severity.toUpperCase()}] ${c.category} · ${c.title}${c.value ? ` (found: ${c.value})` : ''} — ${c.advice}`),
  ].join('\n')
}

export function keywordsContext(ks: SavedKeyword[], max = 40) {
  if (!ks.length) return ''
  return [`SAVED KEYWORDS (${ks.length}; interest 0–100 = relative search interest, KD 0–100 = difficulty):`,
    ...ks.slice(0, max).map((k) => `- ${k.keyword} · intent ${k.intent} · interest ${k.interest} · KD ${k.difficulty}`)].join('\n')
}

export function rankContext(r: RankProject, max = 40) {
  if (!r.domain || !r.keywords.length) return ''
  return [`RANK TRACKING for ${r.domain} (Google ${r.gl.toUpperCase()}):`,
    ...r.keywords.slice(0, max).map((k) => {
      const l = latest(k); const c = change(k)
      return `- ${k.keyword}: ${l ? (l.pos ? `position ${l.pos}` : `not in top ${l.depth}`) : 'not checked yet'}${c ? ` (${c > 0 ? '+' : ''}${c} since last check)` : ''}${l?.url ? ` · ${l.url}` : ''}`
    })].join('\n')
}

export function downloadText(name: string, text: string, type = 'text/markdown') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
