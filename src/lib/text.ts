export interface ContentReport {
  words: number; sentences: number; paragraphs: number; headings: number; chars: number
  readingMin: number; flesch: number; grade: string; avgSentence: number; longSentences: number
  kwCount: number; kwDensity: number; kwInFirst: boolean; kwInHeading: boolean; kwInTitle: boolean
  passive: number; transitions: number; topTerms: { term: string; count: number }[]
  checks: { label: string; ok: boolean | null; detail: string }[]
  score: number
}

function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length <= 3) return 1
  const m = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g)
  return Math.max(1, m ? m.length : 1)
}

const STOP = new Set('the and for are but not you all any can had her was one our out has have this that with from they will what when your which their there been were into more about would them then than its also just like some could make only over such these those very after other most where while each many even must does here how why who did'.split(' '))
const TRANSITIONS = ['however', 'therefore', 'for example', 'for instance', 'in addition', 'moreover', 'because', 'as a result', 'finally', 'first', 'second', 'next', 'meanwhile', 'in short', 'also', 'similarly', 'consequently', 'instead', 'overall']

export function analyzeContent(text: string, keyword: string, title: string): ContentReport {
  const kw = keyword.trim().toLowerCase()
  const lines = text.split(/\n/)
  const headingLines = lines.filter((l) => /^#{1,6}\s/.test(l.trim()))
  const body = lines.map((l) => l.replace(/^#{1,6}\s+/, '')).join('\n')
  const words = body.match(/[A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9'’-]*/g) || []
  const sentencesArr = body.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length > 2)
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim()).length
  const syl = words.reduce((a, w) => a + syllables(w), 0)
  const S = Math.max(1, sentencesArr.length), W = Math.max(1, words.length)
  const flesch = words.length ? Math.round(Math.max(0, Math.min(100, 206.835 - 1.015 * (W / S) - 84.6 * (syl / W)))) : 0
  const grade = flesch >= 80 ? 'Very easy' : flesch >= 65 ? 'Easy' : flesch >= 50 ? 'Fairly difficult' : flesch >= 30 ? 'Difficult' : 'Very difficult'
  const longSentences = sentencesArr.filter((s) => s.split(/\s+/).length > 25).length
  const lower = body.toLowerCase()
  const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const kwCount = kw ? (lower.match(new RegExp(`\\b${esc}\\b`, 'g')) || []).length : 0
  const kwDensity = kw ? +(((kwCount * kw.split(/\s+/).length) / W) * 100).toFixed(2) : 0
  const firstPara = (text.split(/\n\s*\n/).find((p) => p.trim() && !/^#/.test(p.trim())) || '').toLowerCase()
  const kwInFirst = !!kw && firstPara.includes(kw)
  const kwInHeading = !!kw && headingLines.some((h) => h.toLowerCase().includes(kw))
  const kwInTitle = !!kw && title.toLowerCase().includes(kw)
  const passive = (lower.match(/\b(is|are|was|were|be|been|being)\s+\w+(ed|en)\b/g) || []).length
  const transitions = TRANSITIONS.reduce((a, t) => a + (lower.match(new RegExp(`\\b${t}\\b`, 'g')) || []).length, 0)
  const freq = new Map<string, number>()
  words.forEach((w) => { const k = w.toLowerCase(); if (k.length > 3 && !STOP.has(k)) freq.set(k, (freq.get(k) || 0) + 1) })
  const topTerms = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([term, count]) => ({ term, count }))
  const passivePct = S ? (passive / S) * 100 : 0

  const checks = [
    { label: 'Length of 600+ words', ok: words.length >= 600, detail: `${words.length} words` },
    { label: 'Keyword in title', ok: kw ? kwInTitle : null, detail: kwInTitle ? 'Included' : 'Add the keyword to your title' },
    { label: 'Keyword in first paragraph', ok: kw ? kwInFirst : null, detail: kwInFirst ? 'Included' : 'Mention it in the intro' },
    { label: 'Keyword in a subheading', ok: kw ? kwInHeading : null, detail: kwInHeading ? 'Included' : 'Use it in at least one ## heading' },
    { label: 'Keyword density 0.5–2.5%', ok: kw ? kwDensity >= 0.5 && kwDensity <= 2.5 : null, detail: `${kwDensity}% (${kwCount}×)` },
    { label: 'Readability score 50+', ok: words.length ? flesch >= 50 : null, detail: `${flesch} · ${grade}` },
    { label: 'Few long sentences', ok: words.length ? longSentences / S <= 0.2 : null, detail: `${longSentences} over 25 words` },
    { label: 'Subheadings every ~300 words', ok: words.length ? headingLines.length >= Math.floor(words.length / 300) : null, detail: `${headingLines.length} headings` },
    { label: 'Passive voice under 10%', ok: words.length ? passivePct <= 10 : null, detail: `${passivePct.toFixed(0)}% of sentences` },
    { label: 'Uses transition words', ok: words.length ? transitions >= Math.max(1, S * 0.15) : null, detail: `${transitions} found` },
  ]
  const scored = checks.filter((c) => c.ok !== null)
  const lengthBonus = Math.min(1, words.length / 600)
  const score = scored.length ? Math.round((scored.filter((c) => c.ok).length / scored.length) * 85 + lengthBonus * 15) : 0

  return {
    words: words.length, sentences: sentencesArr.length, paragraphs, headings: headingLines.length, chars: text.length,
    readingMin: Math.max(1, Math.round(words.length / 230)), flesch, grade, avgSentence: +(W / S).toFixed(1), longSentences,
    kwCount, kwDensity, kwInFirst, kwInHeading, kwInTitle, passive, transitions, topTerms, checks, score: words.length ? score : 0,
  }
}
