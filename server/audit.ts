import * as cheerio from 'cheerio/slim'

export type Severity = 'pass' | 'warn' | 'fail' | 'info'
export type Category = 'Meta' | 'Content' | 'Technical' | 'Links' | 'Social' | 'Performance'

export interface Check {
  id: string
  category: Category
  title: string
  severity: Severity
  value?: string
  advice: string
  weight: number
}

export interface AuditResult {
  url: string
  finalUrl: string
  source: 'live' | 'pasted'
  fetchedAt: string
  status: number | null
  responseMs: number | null
  bytes: number
  score: number
  categoryScores: Record<Category, number>
  checks: Check[]
  page: {
    title: string
    description: string
    canonical: string
    lang: string
    h1: string[]
    headings: { tag: string; text: string }[]
    wordCount: number
    topTerms: { term: string; count: number; density: number }[]
    images: { total: number; missingAlt: number; samples: string[] }
    links: { internal: number; external: number; nofollow: number; empty: number }
    schemaTypes: string[]
    og: Record<string, string>
    robotsTxt: boolean | null
    sitemap: boolean | null
  }
}

const UA = 'Mozilla/5.0 (compatible; RankoraBot/1.0; +https://rankora.app/bot)'

const STOP = new Set(
  'a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves also get got may might must one two us new use used using like make via per s t don can’t it’s we’re you’re'.split(
    ' ',
  ),
)

export function normalizeUrl(input: string): string {
  let u = input.trim()
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u
  const parsed = new URL(u)
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only http(s) URLs are supported')
  const host = parsed.hostname
  // Block obvious private / loopback targets (basic SSRF guard)
  if (
    /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|::1|\[::1\])/i.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    if (typeof process === 'undefined' || process.env?.ALLOW_PRIVATE_TARGETS !== '1') throw new Error('Private or local addresses cannot be audited')
  }
  return parsed.toString()
}

async function timedFetch(url: string, ms = 15000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    })
  } finally {
    clearTimeout(t)
  }
}

async function exists(url: string): Promise<boolean> {
  try {
    const r = await timedFetch(url, 6000)
    return r.ok
  } catch {
    return false
  }
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

export async function auditUrl(rawUrl: string): Promise<AuditResult> {
  const url = normalizeUrl(rawUrl)
  const started = performance.now()
  const res = await timedFetch(url)
  const html = await res.text()
  const responseMs = Math.round(performance.now() - started)
  const finalUrl = res.url || url
  const origin = new URL(finalUrl).origin
  const [robotsTxt, sitemap] = await Promise.all([exists(origin + '/robots.txt'), exists(origin + '/sitemap.xml')])
  return analyzeHtml(html, { url, finalUrl, source: 'live', status: res.status, responseMs, robotsTxt, sitemap })
}

export interface AnalyzeContext {
  url: string
  finalUrl: string
  source: 'live' | 'pasted'
  status: number | null
  responseMs: number | null
  robotsTxt: boolean | null
  sitemap: boolean | null
}

/** Pure HTML analysis — runs on the server and in the browser (for pasted HTML). */
export function analyzeHtml(html: string, ctx: AnalyzeContext): AuditResult {
  const { url, finalUrl, source, status, responseMs, robotsTxt, sitemap } = ctx
  const origin = new URL(finalUrl).origin
  const $ = cheerio.load(html)
  const checks: Check[] = []
  const add = (c: Check) => checks.push(c)

  // ---------- META ----------
  const title = clean($('head > title').first().text())
  const description = clean($('meta[name="description" i]').attr('content') || '')
  const canonical = $('link[rel="canonical" i]').attr('href') || ''
  const robotsMeta = ($('meta[name="robots" i]').attr('content') || '').toLowerCase()
  const viewport = $('meta[name="viewport" i]').attr('content') || ''
  const lang = $('html').attr('lang') || ''
  const charset = $('meta[charset]').attr('charset') || ($('meta[http-equiv="Content-Type" i]').attr('content') || '')

  add({
    id: 'title',
    category: 'Meta',
    title: 'Title tag',
    weight: 10,
    value: title || '—',
    severity: !title ? 'fail' : title.length < 30 || title.length > 60 ? 'warn' : 'pass',
    advice: !title
      ? 'Add a unique <title> that describes the page and includes the primary keyword.'
      : title.length < 30
        ? `Title is ${title.length} characters. Aim for 30–60 to use the full SERP width.`
        : title.length > 60
          ? `Title is ${title.length} characters and will likely be truncated. Keep it under 60.`
          : `Good length (${title.length} characters).`,
  })
  add({
    id: 'description',
    category: 'Meta',
    title: 'Meta description',
    weight: 8,
    value: description || '—',
    severity: !description ? 'fail' : description.length < 70 || description.length > 160 ? 'warn' : 'pass',
    advice: !description
      ? 'Add a meta description (70–160 characters) that summarizes the page and invites the click.'
      : description.length < 70
        ? `Description is ${description.length} characters — too short to persuade. Aim for 120–160.`
        : description.length > 160
          ? `Description is ${description.length} characters and may be cut off. Keep it under 160.`
          : `Good length (${description.length} characters).`,
  })
  add({
    id: 'canonical',
    category: 'Meta',
    title: 'Canonical URL',
    weight: 5,
    value: canonical || '—',
    severity: canonical ? 'pass' : 'warn',
    advice: canonical
      ? 'Canonical tag present — protects against duplicate-content dilution.'
      : 'Add <link rel="canonical"> pointing to the preferred version of this URL.',
  })
  const noindex = robotsMeta.includes('noindex')
  add({
    id: 'robots-meta',
    category: 'Meta',
    title: 'Indexability',
    weight: 10,
    value: robotsMeta || 'index, follow (default)',
    severity: noindex ? 'fail' : 'pass',
    advice: noindex
      ? 'This page is set to noindex and will not appear in search results. Remove it if that is unintended.'
      : 'Page is indexable by search engines.',
  })
  add({
    id: 'lang',
    category: 'Meta',
    title: 'Language attribute',
    weight: 3,
    value: lang || '—',
    severity: lang ? 'pass' : 'warn',
    advice: lang ? 'Language declared on <html>.' : 'Add a lang attribute to <html> (e.g. lang="en") for accessibility and geo-targeting.',
  })

  // ---------- CONTENT ----------
  const h1 = $('h1')
    .map((_, el) => clean($(el).text()))
    .get()
    .filter(Boolean)
  const headings = $('h1,h2,h3,h4,h5,h6')
    .map((_, el) => ({ tag: (el as any).tagName?.toLowerCase?.() || 'h', text: clean($(el).text()) }))
    .get()
    .filter((h) => h.text)
    .slice(0, 60)

  add({
    id: 'h1',
    category: 'Content',
    title: 'H1 heading',
    weight: 8,
    value: h1.length ? h1.slice(0, 2).join(' · ') : '—',
    severity: h1.length === 1 ? 'pass' : h1.length === 0 ? 'fail' : 'warn',
    advice:
      h1.length === 1
        ? 'Exactly one H1 — clear topical signal.'
        : h1.length === 0
          ? 'Add a single H1 that states the main topic of the page.'
          : `Found ${h1.length} H1 tags. Use one H1 and structure the rest with H2–H3.`,
  })
  const h2count = headings.filter((h) => h.tag === 'h2').length
  add({
    id: 'structure',
    category: 'Content',
    title: 'Heading structure',
    weight: 4,
    value: `${h2count} H2 · ${headings.filter((h) => h.tag === 'h3').length} H3`,
    severity: h2count >= 2 ? 'pass' : 'warn',
    advice: h2count >= 2 ? 'Content is broken into scannable sections.' : 'Use H2 subheadings to break content into scannable sections.',
  })

  const body$ = cheerio.load(html)
  body$('script,style,noscript,svg,template,iframe').remove()
  body$('br,p,div,li,td,th,h1,h2,h3,h4,h5,h6,section,article,header,footer,nav,a,span,button,label').after(' ')
  const bodyText = clean(body$('body').text())
  const words = bodyText.toLowerCase().match(/[a-zà-ÿ0-9][a-zà-ÿ0-9'’-]*/gi) || []
  const wordCount = words.length
  add({
    id: 'wordcount',
    category: 'Content',
    title: 'Content length',
    weight: 7,
    value: `${wordCount.toLocaleString()} words`,
    severity: wordCount >= 600 ? 'pass' : wordCount >= 300 ? 'warn' : 'fail',
    advice:
      wordCount >= 600
        ? 'Substantial content depth.'
        : wordCount >= 300
          ? 'Content is fairly thin. Pages that rank for competitive terms usually cover the topic in more depth.'
          : 'Very little indexable text. Add helpful, original content that answers the searcher’s question.',
  })

  const freq = new Map<string, number>()
  for (const w of words) {
    const k = w.replace(/['’]s$/, '')
    if (k.length < 3 || STOP.has(k) || /^\d+$/.test(k)) continue
    freq.set(k, (freq.get(k) || 0) + 1)
  }
  const topTerms = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([term, count]) => ({ term, count, density: wordCount ? +((count / wordCount) * 100).toFixed(2) : 0 }))
  const stuffed = topTerms.find((t) => t.density > 4 && t.count > 8)
  add({
    id: 'density',
    category: 'Content',
    title: 'Keyword stuffing',
    weight: 4,
    value: topTerms[0] ? `${topTerms[0].term} · ${topTerms[0].density}%` : '—',
    severity: stuffed ? 'warn' : 'pass',
    advice: stuffed
      ? `"${stuffed.term}" makes up ${stuffed.density}% of the text. Use synonyms and natural phrasing.`
      : 'No single term dominates unnaturally.',
  })

  // images
  const imgs = $('img')
  const missingAltEls = imgs.filter((_, el) => !($(el).attr('alt') ?? '').trim())
  const samples = missingAltEls
    .map((_, el) => $(el).attr('src') || '')
    .get()
    .filter(Boolean)
    .slice(0, 5)
  add({
    id: 'alt',
    category: 'Content',
    title: 'Image alt text',
    weight: 5,
    value: `${missingAltEls.length} of ${imgs.length} missing`,
    severity: imgs.length === 0 || missingAltEls.length === 0 ? 'pass' : missingAltEls.length / imgs.length > 0.3 ? 'fail' : 'warn',
    advice:
      missingAltEls.length === 0
        ? 'All images have alt text.'
        : 'Describe every meaningful image with alt text — it helps image search and screen readers.',
  })

  // ---------- LINKS ----------
  let internal = 0,
    external = 0,
    nofollow = 0,
    empty = 0
  $('a').each((_, el) => {
    const href = ($(el).attr('href') || '').trim()
    if (!href || href === '#' || href.startsWith('javascript:')) {
      empty++
      return
    }
    if (/^(mailto|tel):/i.test(href)) return
    if (($(el).attr('rel') || '').includes('nofollow')) nofollow++
    try {
      const abs = new URL(href, finalUrl)
      if (abs.origin === origin) internal++
      else external++
    } catch {
      empty++
    }
  })
  add({
    id: 'internal-links',
    category: 'Links',
    title: 'Internal links',
    weight: 5,
    value: String(internal),
    severity: internal >= 5 ? 'pass' : internal >= 1 ? 'warn' : 'fail',
    advice: internal >= 5 ? 'Good internal linking spreads authority across your site.' : 'Add contextual internal links to related pages to help crawling and ranking.',
  })
  add({
    id: 'external-links',
    category: 'Links',
    title: 'Outbound links',
    weight: 2,
    value: String(external),
    severity: external > 0 ? 'pass' : 'info',
    advice: external > 0 ? 'Links to external sources add context and trust.' : 'Consider citing authoritative external sources where relevant.',
  })
  add({
    id: 'empty-links',
    category: 'Links',
    title: 'Empty or broken anchors',
    weight: 3,
    value: String(empty),
    severity: empty === 0 ? 'pass' : empty > 5 ? 'warn' : 'info',
    advice: empty === 0 ? 'No empty anchors found.' : 'Replace href="#" / javascript: links with real URLs or buttons.',
  })

  // ---------- TECHNICAL ----------
  const https = finalUrl.startsWith('https://')
  add({
    id: 'https',
    category: 'Technical',
    title: 'HTTPS',
    weight: 8,
    value: https ? 'Secure' : 'Not secure',
    severity: https ? 'pass' : 'fail',
    advice: https ? 'Served over HTTPS.' : 'Move the site to HTTPS — it is a ranking signal and browsers flag HTTP as insecure.',
  })
  add({
    id: 'status',
    category: 'Technical',
    title: 'HTTP status',
    weight: 8,
    value: status === null ? 'Not checked' : String(status),
    severity: status === null ? 'info' : status >= 200 && status < 300 ? 'pass' : 'fail',
    advice: status === null ? 'Pasted HTML — run a live URL audit to check the server response.' : status < 300 ? 'Page responds with a success status.' : 'The page does not return 200. Search engines may drop it from the index.',
  })
  add({
    id: 'viewport',
    category: 'Technical',
    title: 'Mobile viewport',
    weight: 6,
    value: viewport || '—',
    severity: viewport.includes('width=device-width') ? 'pass' : 'fail',
    advice: viewport ? 'Responsive viewport declared.' : 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> for mobile-first indexing.',
  })
  add({
    id: 'charset',
    category: 'Technical',
    title: 'Character encoding',
    weight: 2,
    value: charset || '—',
    severity: charset ? 'pass' : 'warn',
    advice: charset ? 'Encoding declared.' : 'Declare <meta charset="utf-8"> early in <head>.',
  })
  add({
    id: 'robots-txt',
    category: 'Technical',
    title: 'robots.txt',
    weight: 3,
    value: robotsTxt === null ? 'Not checked' : robotsTxt ? 'Found' : 'Missing',
    severity: robotsTxt === null ? 'info' : robotsTxt ? 'pass' : 'warn',
    advice: robotsTxt === null ? 'Pasted HTML — robots.txt is checked in live URL audits.' : robotsTxt ? 'robots.txt is reachable.' : 'Add a robots.txt at the site root to guide crawlers.',
  })
  add({
    id: 'sitemap',
    category: 'Technical',
    title: 'XML sitemap',
    weight: 4,
    value: sitemap === null ? 'Not checked' : sitemap ? 'Found' : 'Not at /sitemap.xml',
    severity: sitemap === null ? 'info' : sitemap ? 'pass' : 'warn',
    advice: sitemap === null ? 'Pasted HTML — the sitemap is checked in live URL audits.' : sitemap ? 'Sitemap found at /sitemap.xml.' : 'Publish an XML sitemap and reference it in robots.txt and Search Console.',
  })
  const schemaTypes: string[] = []
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text())
      const walk = (d: any) => {
        if (!d) return
        if (Array.isArray(d)) return d.forEach(walk)
        if (typeof d === 'object') {
          if (d['@type']) [].concat(d['@type']).forEach((t: string) => schemaTypes.push(String(t)))
          if (d['@graph']) walk(d['@graph'])
        }
      }
      walk(data)
    } catch {
      /* ignore invalid json-ld */
    }
  })
  add({
    id: 'schema',
    category: 'Technical',
    title: 'Structured data',
    weight: 5,
    value: schemaTypes.length ? [...new Set(schemaTypes)].join(', ') : '—',
    severity: schemaTypes.length ? 'pass' : 'warn',
    advice: schemaTypes.length
      ? 'JSON-LD structured data found — eligible for rich results.'
      : 'Add JSON-LD schema (Organization, Article, Product, FAQ…) to qualify for rich results.',
  })
  const favicon = $('link[rel*="icon" i]').length > 0
  add({
    id: 'favicon',
    category: 'Technical',
    title: 'Favicon',
    weight: 1,
    value: favicon ? 'Found' : '—',
    severity: favicon ? 'pass' : 'info',
    advice: favicon ? 'Favicon declared.' : 'Declare a favicon — Google shows it next to mobile results.',
  })

  // ---------- SOCIAL ----------
  const og: Record<string, string> = {}
  $('meta[property^="og:"], meta[name^="twitter:"]').each((_, el) => {
    const k = $(el).attr('property') || $(el).attr('name') || ''
    og[k] = $(el).attr('content') || ''
  })
  const ogCore = ['og:title', 'og:description', 'og:image'].filter((k) => og[k])
  add({
    id: 'opengraph',
    category: 'Social',
    title: 'Open Graph tags',
    weight: 4,
    value: `${ogCore.length}/3 core tags`,
    severity: ogCore.length === 3 ? 'pass' : ogCore.length ? 'warn' : 'fail',
    advice: ogCore.length === 3 ? 'Shares will render rich previews.' : 'Add og:title, og:description and og:image so shared links show rich previews.',
  })
  add({
    id: 'twitter',
    category: 'Social',
    title: 'Twitter / X card',
    weight: 2,
    value: og['twitter:card'] || '—',
    severity: og['twitter:card'] ? 'pass' : 'warn',
    advice: og['twitter:card'] ? 'Card type declared.' : 'Add <meta name="twitter:card" content="summary_large_image">.',
  })

  // ---------- PERFORMANCE ----------
  const bytes = new TextEncoder().encode(html).length
  add({
    id: 'ttfb',
    category: 'Performance',
    title: 'Server response',
    weight: 6,
    value: responseMs === null ? 'Not measured' : `${responseMs} ms`,
    severity: responseMs === null ? 'info' : responseMs < 800 ? 'pass' : responseMs < 1800 ? 'warn' : 'fail',
    advice: responseMs === null ? 'Pasted HTML — server speed is measured in live URL audits.' : responseMs < 800 ? 'Fast response from the server.' : 'Slow response. Look at caching, a CDN and server-side rendering costs.',
  })
  add({
    id: 'html-size',
    category: 'Performance',
    title: 'HTML size',
    weight: 3,
    value: `${(bytes / 1024).toFixed(1)} KB`,
    severity: bytes < 150_000 ? 'pass' : bytes < 400_000 ? 'warn' : 'fail',
    advice: bytes < 150_000 ? 'Lean document size.' : 'Large HTML payload. Trim inline scripts/styles and unused markup.',
  })
  const scripts = $('script[src]').length
  const blocking = $('head script[src]:not([async]):not([defer]):not([type="module"])').length
  add({
    id: 'render-blocking',
    category: 'Performance',
    title: 'Render-blocking scripts',
    weight: 4,
    value: `${blocking} blocking · ${scripts} total`,
    severity: blocking === 0 ? 'pass' : blocking <= 2 ? 'warn' : 'fail',
    advice: blocking === 0 ? 'No blocking scripts in <head>.' : 'Add defer/async to scripts in <head> so they do not block first paint.',
  })
  const lazy = $('img[loading="lazy"]').length
  add({
    id: 'lazy',
    category: 'Performance',
    title: 'Lazy-loaded images',
    weight: 2,
    value: `${lazy} of ${imgs.length}`,
    severity: imgs.length <= 3 || lazy > 0 ? 'pass' : 'warn',
    advice: imgs.length <= 3 || lazy > 0 ? 'Images below the fold can defer loading.' : 'Use loading="lazy" on below-the-fold images.',
  })

  // ---------- SCORING ----------
  const pts = (s: Severity) => (s === 'pass' ? 1 : s === 'warn' ? 0.5 : s === 'info' ? 0.85 : 0)
  const cats: Category[] = ['Meta', 'Content', 'Technical', 'Links', 'Social', 'Performance']
  const categoryScores = Object.fromEntries(
    cats.map((c) => {
      const cs = checks.filter((k) => k.category === c)
      const tw = cs.reduce((a, k) => a + k.weight, 0)
      return [c, tw ? Math.round((cs.reduce((a, k) => a + k.weight * pts(k.severity), 0) / tw) * 100) : 100]
    }),
  ) as Record<Category, number>
  const totalW = checks.reduce((a, k) => a + k.weight, 0)
  const score = Math.round((checks.reduce((a, k) => a + k.weight * pts(k.severity), 0) / totalW) * 100)

  return {
    url,
    finalUrl,
    source,
    fetchedAt: new Date().toISOString(),
    status,
    responseMs,
    bytes,
    score,
    categoryScores,
    checks,
    page: {
      title,
      description,
      canonical,
      lang,
      h1,
      headings,
      wordCount,
      topTerms,
      images: { total: imgs.length, missingAlt: missingAltEls.length, samples },
      links: { internal, external, nofollow, empty },
      schemaTypes: [...new Set(schemaTypes)],
      og,
      robotsTxt,
      sitemap,
    },
  }
}
