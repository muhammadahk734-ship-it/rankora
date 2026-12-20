import type { Intent, KeywordIdea } from './api'

/**
 * Rough monthly search volume, estimated from the 0–100 popularity score (how often and how early
 * the phrase shows up in autocomplete) on a log scale. It's a guide for comparing keywords,
 * not an exact figure: exact volumes need a paid data source such as Google Ads.
 */
export function estVolume(k: Pick<KeywordIdea, 'interest' | 'words'>) {
  const mult = k.words <= 2 ? 1.6 : k.words >= 5 ? 0.5 : 1
  const v = 10 ** (1.3 + (k.interest / 100) * 3.2) * mult
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1)
  return Math.max(10, Math.round(v / mag) * mag)
}

export function fmtVol(v: number) {
  if (v >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`
  if (v >= 1000) return `${+(v / 1000).toFixed(v >= 10_000 ? 0 : 1)}K`
  return String(v)
}

export const INTENT_ORDER: Intent[] = ['Informational', 'Commercial', 'Transactional', 'Navigational']

/** Low difficulty + above-median volume. */
export function quickWins(ideas: KeywordIdea[]) {
  const vols = ideas.map(estVolume).sort((a, b) => a - b)
  const median = vols[Math.floor(vols.length / 2)] ?? 0
  return { median, isWin: (k: KeywordIdea) => k.difficulty < 40 && estVolume(k) >= median }
}
