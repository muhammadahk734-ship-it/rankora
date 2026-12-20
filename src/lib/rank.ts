import type { RankPoint, TrackedKeyword } from './storage'

/** Typical organic click-through rate by position (rounded industry averages). */
export function ctr(pos: number | null) {
  if (!pos) return 0
  const top = [0.28, 0.15, 0.11, 0.08, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02]
  return pos <= 10 ? top[pos - 1] : pos <= 20 ? 0.01 : pos <= 50 ? 0.003 : 0.001
}

export const latest = (k: TrackedKeyword): RankPoint | undefined => k.history[k.history.length - 1]
export const previous = (k: TrackedKeyword): RankPoint | undefined => k.history[k.history.length - 2]

/** Positive = moved up (e.g. 8 → 5 is +3). Entering the results counts from just past the checked depth. */
export function change(k: TrackedKeyword): number | null {
  const a = previous(k), b = latest(k)
  if (!a || !b) return null
  const pa = a.pos ?? a.depth + 1, pb = b.pos ?? b.depth + 1
  if (a.pos === null && b.pos === null) return 0
  return pa - pb
}

export function best(k: TrackedKeyword) {
  const ps = k.history.map((h) => h.pos).filter((p): p is number => p !== null)
  return ps.length ? Math.min(...ps) : null
}

/** 0–100: share of the clicks you'd get if every tracked keyword ranked #1. */
export function visibility(points: (number | null)[]) {
  if (!points.length) return 0
  return Math.round((points.reduce<number>((a, p) => a + ctr(p), 0) / (points.length * ctr(1))) * 1000) / 10
}

export function summary(keywords: TrackedKeyword[]) {
  const checked = keywords.filter((k) => k.history.length)
  const pos = checked.map((k) => latest(k)!.pos)
  const ranked = pos.filter((p): p is number => p !== null)
  const changes = checked.map(change).filter((c): c is number => c !== null)
  return {
    checked: checked.length,
    visibility: visibility(pos),
    avg: ranked.length ? Math.round((ranked.reduce((a, b) => a + b, 0) / ranked.length) * 10) / 10 : null,
    top3: ranked.filter((p) => p <= 3).length,
    top10: ranked.filter((p) => p <= 10).length,
    top100: ranked.length,
    notRanking: pos.length - ranked.length,
    up: changes.filter((c) => c > 0).length,
    down: changes.filter((c) => c < 0).length,
  }
}

export const BUCKETS = [['1–3', 1, 3], ['4–10', 4, 10], ['11–20', 11, 20], ['21–50', 21, 50], ['51–100', 51, 100]] as const

/** Visibility per day: each keyword's most recent position on or before that day. */
export function visibilityTrend(keywords: TrackedKeyword[]) {
  const days = [...new Set(keywords.flatMap((k) => k.history.map((h) => h.at.slice(0, 10))))].sort()
  return days.map((day) => {
    const pts = keywords.map((k) => [...k.history].reverse().find((h) => h.at.slice(0, 10) <= day)).filter(Boolean) as RankPoint[]
    const ranked = pts.map((p) => p.pos).filter((p): p is number => p !== null)
    return { day, visibility: visibility(pts.map((p) => p.pos)), avg: ranked.length ? ranked.reduce((a, b) => a + b, 0) / ranked.length : null, n: pts.length }
  })
}
