import type { AuditResult } from '../../server/audit'
import type { KeywordReport } from '../../server/keywords'
import type { PageSpeedResult, Strategy } from '../../server/pagespeed'
import type { RankResult } from '../../server/rank'
export type { RankResult, SerpItem, RankSource } from '../../server/rank'
export type { PageSpeedResult, Strategy, Rating } from '../../server/pagespeed'
export type { AuditResult, Check, Category, Severity } from '../../server/audit'
export type { KeywordReport, KeywordIdea, Intent } from '../../server/keywords'

import { authHeaders } from './supabase'

/** True when built as a static preview with no Rankora server behind it. */
export const STATIC = import.meta.env.VITE_STATIC === '1'

/** Error from our API. code 'limit' = today's plan allowance is used up; 'auth' = session expired. */
export class ApiError extends Error {
  constructor(message: string, public code?: string, public feature?: string) { super(message) }
}

async function handle<T>(r: Response): Promise<T> {
  let data: any = null
  try { data = await r.json() } catch { /* non-json */ }
  if (!r.ok) throw new ApiError(data?.error || `Request failed (${r.status})`, data?.code, data?.feature)
  return data as T
}

/** fetch with the signed-in user's token, so the server can check the plan and count usage. */
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = { ...(init.headers as Record<string, string> | undefined), ...(await authHeaders()) }
  return handle<T>(await fetch(path, { ...init, headers }))
}

export const api = {
  audit: (url: string) => {
    if (STATIC) return Promise.reject(new Error('Live URL audits need the Rankora server. In this preview, use “Paste HTML” to audit a page’s source.'))
    return call<AuditResult>('/api/audit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) })
  },
  pagespeed: (url: string, strategy: Strategy) => {
    if (STATIC) return Promise.reject(new Error('PageSpeed tests run through the Rankora server.'))
    return call<PageSpeedResult>(`/api/pagespeed?url=${encodeURIComponent(url)}&strategy=${strategy}`)
  },
  rank: (q: string, domain: string, gl = 'us') => {
    if (STATIC) return Promise.reject(new Error('Rank checks search the web through the Rankora server, so they don’t run in this preview.'))
    return call<RankResult>(`/api/rank?q=${encodeURIComponent(q)}&domain=${encodeURIComponent(domain)}&gl=${gl}`)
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
    return call<KeywordReport>(`/api/keywords?q=${encodeURIComponent(q)}&hl=${hl}&gl=${gl}`)
  },
}
