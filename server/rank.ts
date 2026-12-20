import * as cheerio from 'cheerio/slim'

/**
 * Rank checking: where does a domain appear in the search results for a keyword?
 *
 * Sources, in order:
 *  1. Google results via Serper.dev when SERPER_API_KEY is set (free tier: 2,500 searches, no card).
 *  2. DuckDuckGo's HTML results (no key). Positions there differ from Google's, so they're labelled approximate.
 */

export type RankSource = 'google' | 'duckduckgo'

export interface SerpItem { position: number; title: string; url: string; host: string }
export interface RankResult {
  keyword: string
  domain: string
  gl: string
  source: RankSource
  checkedAt: string
  /** 1-based position of the first result on the domain, or null if not in the checked results */
  position: number | null
  url: string | null
  /** How many results were checked (e.g. 100 for Google, ~30 for DuckDuckGo) */
  depth: number
  top: SerpItem[]
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
const cache = new Map<string, { at: number; data: RankResult }>()
const TTL = 60 * 60 * 1000

export function cleanDomain(input: string) {
  let d = input.trim().toLowerCase()
  if (!d) throw new Error('Enter your domain, e.g. example.com')
  if (!/^https?:\/\//.test(d)) d = 'https://' + d
  let host: string
  try { host = new URL(d).hostname } catch { throw new Error('That domain doesn’t look valid') }
  host = host.replace(/^www\./, '')
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) throw new Error('That domain doesn’t look valid')
  return host
}

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase() } catch { return '' } }
export const matches = (host: string, domain: string) => host === domain || host.endsWith('.' + domain)

async function fromSerper(q: string, gl: string, hl: string): Promise<SerpItem[]> {
  const r = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': process.env.SERPER_API_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify({ q, gl, hl, num: 100 }),
    signal: AbortSignal.timeout(20_000),
  })
  if (r.status === 401 || r.status === 403) throw new Error('The Serper API key was rejected. Check SERPER_API_KEY.')
  if (r.status === 429 || r.status === 402) throw new Error('Serper search credits are used up for now.')
  if (!r.ok) throw new Error(`Google results service error (${r.status})`)
  const data: any = await r.json()
  return (data.organic || []).map((o: any, i: number) => ({ position: o.position ?? i + 1, title: String(o.title || ''), url: String(o.link || ''), host: hostOf(String(o.link || '')) }))
}

const DDG_REGION: Record<string, string> = { us: 'us-en', gb: 'uk-en', ca: 'ca-en', au: 'au-en', in: 'in-en', de: 'de-de', fr: 'fr-fr', es: 'es-es', ae: 'xa-en', pk: 'pk-en' }

export function parseDuckDuckGo(html: string): SerpItem[] {
  const $ = cheerio.load(html)
  const out: SerpItem[] = []
  $('.result').each((_, el) => {
    const r = $(el)
    if (r.hasClass('result--ad') || r.find('.badge--ad').length) return
    const a = r.find('a.result__a').first()
    let href = a.attr('href') || ''
    const m = href.match(/[?&]uddg=([^&]+)/)
    if (m) href = decodeURIComponent(m[1])
    if (href.startsWith('//')) href = 'https:' + href
    if (!/^https?:\/\//.test(href)) return
    out.push({ position: out.length + 1, title: a.text().trim(), url: href, host: hostOf(href) })
  })
  return out
}

async function fromDuckDuckGo(q: string, gl: string): Promise<SerpItem[]> {
  const r = await fetch('https://html.duckduckgo.com/html/', {
    method: 'POST',
    headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html' },
    body: new URLSearchParams({ q, kl: DDG_REGION[gl] || 'wt-wt' }).toString(),
    signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new Error(`The free search source is unavailable right now (${r.status}). Add a free SERPER_API_KEY for Google results.`)
  const items = parseDuckDuckGo(await r.text())
  if (!items.length) throw new Error('The free search source returned no results (it may be rate-limiting this server). Try again later, or add a free SERPER_API_KEY for Google results.')
  return items
}

export async function checkRank(keywordRaw: string, domainRaw: string, gl = 'us', hl = 'en'): Promise<RankResult> {
  const keyword = keywordRaw.trim().replace(/\s+/g, ' ').slice(0, 120)
  if (!keyword) throw new Error('Enter a keyword')
  const domain = cleanDomain(domainRaw)
  const source: RankSource = process.env.SERPER_API_KEY ? 'google' : 'duckduckgo'
  const key = `${source}|${gl}|${keyword.toLowerCase()}|${domain}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.data

  let items: SerpItem[]
  try {
    items = source === 'google' ? await fromSerper(keyword, gl, hl) : await fromDuckDuckGo(keyword, gl)
  } catch (e: any) {
    if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw new Error('The search source took too long to answer. Try again.')
    if (e instanceof TypeError) throw new Error(source === 'google' ? 'Couldn’t reach the Google results service. Try again in a moment.' : 'Couldn’t reach the free search source (it may be unavailable) from this server. Try again later, or add a free SERPER_API_KEY for Google results.')
    throw e
  }
  const found = items.find((i) => matches(i.host, domain))
  const data: RankResult = {
    keyword, domain, gl, source,
    checkedAt: new Date().toISOString(),
    position: found?.position ?? null,
    url: found?.url ?? null,
    depth: items.length,
    top: items.slice(0, 10),
  }
  cache.set(key, { at: Date.now(), data })
  return data
}
