export type Intent = 'Informational' | 'Commercial' | 'Transactional' | 'Navigational'

export interface KeywordIdea {
  keyword: string
  group: string
  words: number
  intent: Intent
  /** 0-100 relative popularity estimate, from how often/early the phrase surfaces in autocomplete */
  interest: number
  /** 0-100 heuristic ranking difficulty estimate */
  difficulty: number
  /** 0-100 combined opportunity score */
  opportunity: number
}

export interface KeywordReport {
  seed: string
  source: 'google' | 'duckduckgo' | 'offline'
  ideas: KeywordIdea[]
  questions: string[]
  clusters: { name: string; count: number }[]
}

const QUESTION = ['how', 'what', 'why', 'when', 'where', 'which', 'who', 'can', 'is', 'does', 'are']
const PREP = ['for', 'with', 'without', 'near', 'vs', 'to', 'like']
const COMMERCIAL = ['best', 'top', 'review', 'reviews', 'vs', 'alternative', 'alternatives', 'compare', 'comparison', 'cheap', 'affordable']
const TRANSACTIONAL = ['buy', 'price', 'pricing', 'cost', 'discount', 'coupon', 'deal', 'order', 'free trial', 'download', 'hire', 'subscribe', 'near me']
const NAV = ['login', 'sign in', 'app', 'website', 'official', '.com', 'account', 'dashboard']

export function classifyIntent(k: string): Intent {
  const s = ` ${k.toLowerCase()} `
  if (NAV.some((w) => s.includes(` ${w} `))) return 'Navigational'
  if (TRANSACTIONAL.some((w) => s.includes(` ${w} `))) return 'Transactional'
  if (COMMERCIAL.some((w) => s.includes(` ${w} `))) return 'Commercial'
  return 'Informational'
}

async function fetchJson(url: string, ms = 5000): Promise<any> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 RankoraBot/1.0' } })
    if (!r.ok) throw new Error(String(r.status))
    return await r.json()
  } finally {
    clearTimeout(t)
  }
}

async function googleSuggest(q: string, hl: string, gl: string): Promise<string[]> {
  const data = await fetchJson(
    `https://suggestqueries.google.com/complete/search?client=firefox&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(gl)}&q=${encodeURIComponent(q)}`,
  )
  return Array.isArray(data?.[1]) ? data[1] : []
}

async function ddgSuggest(q: string): Promise<string[]> {
  const data = await fetchJson(`https://duckduckgo.com/ac/?type=list&q=${encodeURIComponent(q)}`)
  return Array.isArray(data?.[1]) ? data[1] : []
}

function offlineExpand(seed: string): string[][] {
  const mods = [
    `what is ${seed}`, `how to ${seed}`, `why ${seed} matters`, `how much does ${seed} cost`, `which ${seed} tool is best`,
    `${seed} tools`, `${seed} guide`, `${seed} tips`, `${seed} examples`, `${seed} checklist`,
    `best ${seed}`, `${seed} for beginners`, `${seed} for small business`, `free ${seed}`, `${seed} software`,
    `${seed} pricing`, `${seed} vs`, `${seed} strategy`, `${seed} services`, `${seed} course`, `${seed} template`,
    `${seed} 2027`, `${seed} near me`, `how to do ${seed}`, `what is ${seed} and how does it work`,
  ]
  return [mods]
}

function difficultyOf(k: string, interest: number, intent: Intent): number {
  const words = k.split(/\s+/).length
  let d = 78 - (words - 1) * 13 // long-tail is easier
  d += (interest - 50) * 0.35 // popular phrases attract more competition
  if (intent === 'Commercial') d += 10
  if (intent === 'Transactional') d += 6
  if (QUESTION.includes(k.split(' ')[0])) d -= 8
  if (/\b(20\d\d)\b/.test(k)) d -= 4
  return Math.max(4, Math.min(98, Math.round(d)))
}

export async function researchKeywords(seedRaw: string, hl = 'en', gl = 'us', offlineOnly = false): Promise<KeywordReport> {
  const seed = seedRaw.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80)
  if (!seed) throw new Error('Enter a seed keyword')

  const queries = [
    seed,
    ...'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => `${seed} ${c}`),
    ...QUESTION.map((q) => `${q} ${seed}`),
    ...PREP.map((p) => `${seed} ${p}`),
    `best ${seed}`,
  ]

  let source: KeywordReport['source'] = 'google'
  let lists: string[][] = []
  const runAll = async (fn: (q: string) => Promise<string[]>) => {
    const out = await Promise.allSettled(queries.map((q) => fn(q)))
    return out.map((r) => (r.status === 'fulfilled' ? r.value : []))
  }
  try {
    if (offlineOnly) throw new Error('offline')
    lists = await runAll((q) => googleSuggest(q, hl, gl))
    if (lists.every((l) => l.length === 0)) throw new Error('empty')
  } catch {
    try {
      if (offlineOnly) throw new Error('offline')
      source = 'duckduckgo'
      lists = await runAll(ddgSuggest)
      if (lists.every((l) => l.length === 0)) throw new Error('empty')
    } catch {
      source = 'offline'
      // one phrase per list so each gets its own group and position-free score
      const flat = offlineExpand(seed)[0]
      lists = []
      queries.length = 0
      flat.forEach((k, i) => {
        queries.push(k.startsWith('best ') ? 'best ' + seed : QUESTION.includes(k.split(' ')[0]) ? k : seed + ' for')
        lists.push(Array(1 + (i * 7) % 5).fill(k))
      })
      lists.unshift([seed])
      queries.unshift(seed)
    }
  }

  // Score each phrase: earlier positions and repeated appearances = more popular.
  const scores = new Map<string, { s: number; group: string }>()
  lists.forEach((list, li) => {
    const q = queries[li] ?? seed
    const group = q === seed ? 'Core' : QUESTION.includes(q.split(' ')[0]) ? 'Questions' : PREP.some((p) => q.endsWith(' ' + p)) ? 'Modifiers' : q.startsWith('best ') ? 'Commercial' : 'A–Z'
    list.forEach((raw, pos) => {
      const k = String(raw).toLowerCase().trim()
      if (!k || k.length > 90) return
      const prev = scores.get(k)
      const pts = (10 - Math.min(pos, 9)) * (q === seed ? 1.6 : 1)
      scores.set(k, { s: (prev?.s || 0) + pts, group: prev?.group || group })
    })
  })
  if (!scores.has(seed)) scores.set(seed, { s: 30, group: 'Core' })

  const max = Math.max(...[...scores.values()].map((v) => v.s), 1)
  const ideas: KeywordIdea[] = [...scores.entries()].map(([keyword, { s, group }]) => {
    const interest = Math.max(3, Math.round(Math.sqrt(s / max) * 100))
    const intent = classifyIntent(keyword)
    const difficulty = difficultyOf(keyword, interest, intent)
    const opportunity = Math.round(interest * 0.55 + (100 - difficulty) * 0.45)
    return { keyword, group, words: keyword.split(/\s+/).length, intent, interest, difficulty, opportunity }
  })
  ideas.sort((a, b) => b.opportunity - a.opportunity)

  const questions = ideas.filter((i) => QUESTION.includes(i.keyword.split(' ')[0])).map((i) => i.keyword).slice(0, 25)

  // Simple clustering by most frequent non-seed modifier word
  const seedWords = new Set(seed.split(' '))
  const modCount = new Map<string, number>()
  ideas.forEach((i) =>
    i.keyword.split(' ').forEach((w) => {
      if (w.length > 2 && !seedWords.has(w) && !QUESTION.includes(w) && !PREP.includes(w)) modCount.set(w, (modCount.get(w) || 0) + 1)
    }),
  )
  const clusters = [...modCount.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([name, count]) => ({ name, count }))

  return { seed, source, ideas: ideas.slice(0, 250), questions, clusters }
}
