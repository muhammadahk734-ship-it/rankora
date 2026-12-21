import { Fragment, type ReactNode } from 'react'

/** Small, safe Markdown renderer for AI answers: builds React elements (never raw HTML). */

function inline(text: string, key = 'i'): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g
  let last = 0
  let m: RegExpExecArray | null
  let n = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const k = `${key}-${n++}`
    if (m[1]) out.push(<code key={k} className="rounded bg-mistv px-1.5 py-0.5 font-mono text-[0.88em] text-iris">{t.slice(1, -1)}</code>)
    else if (m[2] || m[3]) out.push(<strong key={k} className="font-semibold text-iris">{inline(t.slice(2, -2), k)}</strong>)
    else if (m[4]) out.push(<em key={k}>{inline(t.slice(1, -1), k)}</em>)
    else if (m[5]) {
      const label = t.slice(1, t.indexOf(']('))
      out.push(<a key={k} href={m[6]} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-amethyst underline underline-offset-2">{label}</a>)
    }
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

type Block =
  | { t: 'h'; level: number; text: string }
  | { t: 'p'; text: string }
  | { t: 'ul' | 'ol'; items: { text: string; sub: string[] }[] }
  | { t: 'code'; text: string; lang: string }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'quote'; text: string }
  | { t: 'hr' }

const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())

function parse(src: string): Block[] {
  const lines = src.replace(/\r/g, '').split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    const fence = line.match(/^\s*```(\w*)/)
    if (fence) {
      const body: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++])
      i++
      blocks.push({ t: 'code', text: body.join('\n'), lang: fence[1] })
      continue
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/)
    if (h) { blocks.push({ t: 'h', level: h[1].length, text: h[2].replace(/#+\s*$/, '') }); i++; continue }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { blocks.push({ t: 'hr' }); i++; continue }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = cells(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]))
      blocks.push({ t: 'table', head, rows })
      continue
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = []
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''))
      blocks.push({ t: 'quote', text: body.join(' ') })
      continue
    }
    const li = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/)
    if (li) {
      const ordered = /\d/.test(li[2])
      const items: { text: string; sub: string[] }[] = []
      const baseIndent = li[1].length
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/)
        if (m && m[1].length <= baseIndent + 1) { items.push({ text: m[3], sub: [] }); i++; continue }
        if (m && items.length) { items[items.length - 1].sub.push(m[3]); i++; continue }
        if (lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1].text += ' ' + lines[i].trim(); i++; continue }
        break
      }
      blocks.push({ t: ordered ? 'ol' : 'ul', items })
      continue
    }
    const para: string[] = [line.trim()]
    i++
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*```|\s*([-*+]|\d+[.)])\s|\s*>|\s*\|)/.test(lines[i])) para.push(lines[i++].trim())
    blocks.push({ t: 'p', text: para.join(' ') })
  }
  return blocks
}

export default function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const blocks = parse(text)
  return (
    <div className={`space-y-3 text-[15px] leading-relaxed text-charcoal ${className}`}>
      {blocks.map((b, i) => {
        const k = `b${i}`
        switch (b.t) {
          case 'h': {
            const cls = b.level <= 1 ? 'pt-2 text-[24px]' : b.level === 2 ? 'pt-3 text-[20px]' : 'pt-1 text-[16px] font-semibold'
            const Tag = (`h${Math.min(b.level + 1, 6)}`) as 'h2'
            return <Tag key={k} className={`${cls} text-iris`}>{inline(b.text, k)}</Tag>
          }
          case 'p': return <p key={k}>{inline(b.text, k)}</p>
          case 'ul': case 'ol': {
            const L = b.t === 'ul' ? 'ul' : 'ol'
            return (
              <L key={k} className={`space-y-1.5 pl-5 ${b.t === 'ul' ? 'list-disc marker:text-amethyst' : 'list-decimal marker:font-semibold marker:text-amethyst'}`}>
                {b.items.map((it, j) => (
                  <li key={j} className="pl-1">
                    {inline(it.text, `${k}-${j}`)}
                    {it.sub.length > 0 && <ul className="mt-1 list-[circle] space-y-1 pl-5 marker:text-ash">{it.sub.map((s, x) => <li key={x}>{inline(s, `${k}-${j}-${x}`)}</li>)}</ul>}
                  </li>
                ))}
              </L>
            )
          }
          case 'code': return <pre key={k} className="scroll-thin overflow-x-auto rounded-card bg-iris p-4 font-mono text-[13px] leading-relaxed text-white"><code>{b.text}</code></pre>
          case 'quote': return <blockquote key={k} className="border-l-4 border-amethyst/40 bg-mistv px-4 py-2 text-slate">{inline(b.text, k)}</blockquote>
          case 'hr': return <hr key={k} className="border-mist" />
          case 'table': return (
            <div key={k} className="scroll-thin overflow-x-auto rounded-card border border-mist">
              <table className="w-full text-sm">
                <thead className="bg-paper"><tr>{b.head.map((h, j) => <th key={j} className="border-b border-mist px-3 py-2 text-left font-semibold text-iris">{inline(h, `${k}h${j}`)}</th>)}</tr></thead>
                <tbody>{b.rows.map((r, j) => <tr key={j} className="border-b border-mist last:border-0">{r.map((c, x) => <td key={x} className="px-3 py-2 align-top">{inline(c, `${k}-${j}-${x}`)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )
          default: return <Fragment key={k} />
        }
      })}
    </div>
  )
}
