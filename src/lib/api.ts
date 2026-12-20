import type { AuditResult } from '../../server/audit'
import type { KeywordReport } from '../../server/keywords'
import type { PageSpeedResult, Strategy } from '../../server/pagespeed'
import type { RankResult } from '../../server/rank'
export type { RankResult, SerpItem, RankSource } from '../../server/rank'
export type { PageSpeedResult, Strategy, Rating } from '../../server/pagespeed'
export type { AuditResult, Check, Category, Severity } from '../../server/audit'
export type { KeywordReport, KeywordIdea, Intent } from '../../server/keywords'

/** True when built as a static preview with no Rankora server behind it. */
export const STATIC = import.meta.env.VITE_STATIC === '1'

async function handle<T>(r: Response): Promise<T> {
  let data: any = null
  try { data = await r.json() } catch { /* non-json */ }
  if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`)
  return data as T
}

export const api = {
  audit: (url: string) => {
    if (STATIC) return Promise.reject(new Error('Live URL audits need the Rankora server. In this preview, use “Paste HTML” to audit a page’s source.'))
    return fetch('/api/audit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) }).then((r) => handle<AuditResult>(r))
  },
  pagespeed: (url: string, strategy: Strategy) => {
    if (STATIC) return Promise.reject(new Error('PageSpeed tests run through the Rankora server.'))
    return fetch(`/api/pagespeed?url=${encodeURIComponent(url)}&strategy=${strategy}`).then((r) => handle<PageSpeedResult>(r))
  },
  rank: (q: string, domain: string, gl = 'us') => {
    if (STATIC) return Promise.reject(new Error('Rank checks search the web through the Rankora server, so they don’t run in this preview.'))
    return fetch(`/api/rank?q=${encodeURIComponent(q)}&domain=${encodeURIComponent(domain)}&gl=${gl}`).then((r) => handle<RankResult>(r))
  },
  async auditHtml(html: string, url: string): Promise<AuditResult> {
    const { analyzeHtml } = await import('../../server/audit')
    let u = url.trim() || 'https://example.com/'
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u
    const finalUrl = new URL(u).toString()
    return analyzeHtml(html, { url: finalUrl, finalUrl, source: 'pasted', status: null, responseMs: null, robotsTxt: null, sitemap: null })
  },
  async keywords(q: string, hl = 'en', gl = 'us'): Promise<KeywordReport> {
    if (STATIC) {
      const { researchKeywords } = await import('../../server/keywords')
      return researchKeywords(q, hl, gl, true)
    }
    return fetch(`/api/keywords?q=${encodeURIComponent(q)}&hl=${hl}&gl=${gl}`).then((r) => handle<KeywordReport>(r))
  },
}
