let ctx: CanvasRenderingContext2D | null = null
/** Approximate rendered pixel width as Google shows it (Arial-like 20px title, 14px description). */
export function pixelWidth(text: string, font: string) {
  if (!ctx) ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return text.length * 9
  ctx.font = font
  return Math.round(ctx.measureText(text).width)
}
export const TITLE_FONT = '20px Arial, sans-serif'
export const DESC_FONT = '14px Arial, sans-serif'
export const TITLE_MAX_PX = 580
export const DESC_MAX_PX = 920

export function truncateToPx(text: string, font: string, max: number) {
  if (pixelWidth(text, font) <= max) return text
  let lo = 0, hi = text.length
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pixelWidth(text.slice(0, mid) + ' …', font) <= max) lo = mid; else hi = mid - 1 }
  return text.slice(0, lo).replace(/\s+\S*$/, '') + ' …'
}

export function escapeAttr(s: string) { return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') }
