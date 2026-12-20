import { normalizeUrl } from './audit.ts'

export type Strategy = 'mobile' | 'desktop'
export type Rating = 'good' | 'average' | 'poor'

export interface PageSpeedResult {
  url: string
  strategy: Strategy
  fetchedAt: string
  lighthouseVersion: string
  scores: { performance: number | null; seo: number | null; accessibility: number | null; bestPractices: number | null }
  /** Lab metrics measured by Lighthouse during this run */
  lab: { id: string; label: string; value: string; score: number | null; rating: Rating }[]
  /** Real-user (Chrome UX Report) data, when Google has enough traffic for the page or site */
  field: { scope: 'page' | 'origin'; overall: Rating | null; metrics: { id: string; label: string; value: string; rating: Rating }[] } | null
  opportunities: { id: string; title: string; savings: string; savingsMs: number }[]
  diagnostics: { id: string; title: string; value: string }[]
  screenshot: string | null
}

const ENDPOINT = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
const cache = new Map<string, { at: number; data: PageSpeedResult }>()
const TTL = 10 * 60 * 1000

const rateScore = (s: number | null): Rating => (s === null ? 'average' : s >= 0.9 ? 'good' : s >= 0.5 ? 'average' : 'poor')
const rateField = (c?: string): Rating => (c === 'FAST' ? 'good' : c === 'AVERAGE' ? 'average' : 'poor')
const pct = (s?: number | null) => (typeof s === 'number' ? Math.round(s * 100) : null)

const LAB = [
  ['largest-contentful-paint', 'Largest Contentful Paint'],
  ['first-contentful-paint', 'First Contentful Paint'],
  ['total-blocking-time', 'Total Blocking Time'],
  ['cumulative-layout-shift', 'Cumulative Layout Shift'],
  ['speed-index', 'Speed Index'],
  ['server-response-time', 'Server response time'],
] as const

const FIELD = [
  ['LARGEST_CONTENTFUL_PAINT_MS', 'Largest Contentful Paint', (v: number) => `${(v / 1000).toFixed(1)} s`],
  ['INTERACTION_TO_NEXT_PAINT', 'Interaction to Next Paint', (v: number) => `${v} ms`],
  ['CUMULATIVE_LAYOUT_SHIFT_SCORE', 'Cumulative Layout Shift', (v: number) => (v / 100).toFixed(2)],
  ['FIRST_CONTENTFUL_PAINT_MS', 'First Contentful Paint', (v: number) => `${(v / 1000).toFixed(1)} s`],
  ['EXPERIMENTAL_TIME_TO_FIRST_BYTE', 'Time to First Byte', (v: number) => `${(v / 1000).toFixed(2)} s`],
] as const

export async function runPageSpeed(rawUrl: string, strategy: Strategy = 'mobile'): Promise<PageSpeedResult> {
  const url = normalizeUrl(rawUrl)
  const key = `${strategy}:${url}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.data

  const qs = new URLSearchParams({ url, strategy })
  for (const c of ['PERFORMANCE', 'SEO', 'ACCESSIBILITY', 'BEST_PRACTICES']) qs.append('category', c)
  if (process.env.PAGESPEED_API_KEY) qs.set('key', process.env.PAGESPEED_API_KEY)

  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 90_000)
  let res: Response
  try {
    res = await fetch(`${ENDPOINT}?${qs}`, { signal: ctrl.signal })
  } catch (e: any) {
    throw new Error(e?.name === 'AbortError' ? 'PageSpeed Insights took longer than 90 seconds. Try again.' : 'Could not reach PageSpeed Insights.')
  } finally {
    clearTimeout(t)
  }
  const json: any = await res.json().catch(() => null)
  if (!res.ok) {
    const msg: string = json?.error?.message || `PageSpeed Insights returned ${res.status}`
    if (res.status === 429 || /quota/i.test(msg))
      throw new Error(process.env.PAGESPEED_API_KEY ? 'PageSpeed Insights quota reached. Try again later.' : 'Google’s shared quota is used up. Add a free PAGESPEED_API_KEY to .env to get your own daily quota.')
    if (/API key not valid/i.test(msg)) throw new Error('The PAGESPEED_API_KEY in .env is not valid.')
    throw new Error(msg.replace(/^Lighthouse returned error: /, 'Google could not test this page: '))
  }

  const lr = json.lighthouseResult
  const cats = lr?.categories || {}
  const audits = lr?.audits || {}

  const lab = LAB.filter(([id]) => audits[id]).map(([id, label]) => ({
    id,
    label,
    value: (audits[id].displayValue || '—').replace(/^Root document took /, ''),
    score: audits[id].score ?? null,
    rating: rateScore(audits[id].score ?? null),
  }))

  const le = json.loadingExperience?.metrics ? json.loadingExperience : json.originLoadingExperience?.metrics ? json.originLoadingExperience : null
  const field = le
    ? {
        scope: (le === json.loadingExperience && !le.origin_fallback ? 'page' : 'origin') as 'page' | 'origin',
        overall: le.overall_category ? rateField(le.overall_category) : null,
        metrics: FIELD.filter(([id]) => le.metrics[id]).map(([id, label, fmt]) => ({
          id,
          label,
          value: fmt(le.metrics[id].percentile),
          rating: rateField(le.metrics[id].category),
        })),
      }
    : null

  const opportunities = Object.entries<any>(audits)
    .filter(([, a]) => a.details?.type === 'opportunity' && (a.details.overallSavingsMs ?? 0) > 50 && (a.score ?? 1) < 0.9)
    .map(([id, a]) => ({ id, title: a.title, savingsMs: Math.round(a.details.overallSavingsMs), savings: `${(a.details.overallSavingsMs / 1000).toFixed(2)} s` }))
    .sort((a, b) => b.savingsMs - a.savingsMs)
    .slice(0, 8)

  const diagnostics = ['dom-size', 'bootup-time', 'mainthread-work-breakdown', 'total-byte-weight', 'network-requests', 'third-party-summary']
    .filter((id) => audits[id]?.displayValue)
    .map((id) => ({ id, title: audits[id].title, value: audits[id].displayValue }))

  const data: PageSpeedResult = {
    url: lr?.finalDisplayedUrl || lr?.finalUrl || url,
    strategy,
    fetchedAt: new Date().toISOString(),
    lighthouseVersion: lr?.lighthouseVersion || '',
    scores: {
      performance: pct(cats.performance?.score),
      seo: pct(cats.seo?.score),
      accessibility: pct(cats.accessibility?.score),
      bestPractices: pct(cats['best-practices']?.score),
    },
    lab,
    field,
    opportunities,
    diagnostics,
    screenshot: audits['final-screenshot']?.details?.data || null,
  }
  cache.set(key, { at: Date.now(), data })
  return data
}
