import { Check, Copy, Monitor, MoreVertical, Smartphone } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DESC_FONT, DESC_MAX_PX, TITLE_FONT, TITLE_MAX_PX, escapeAttr, pixelWidth, truncateToPx } from '../../lib/serp'
import { Meter } from '../../components/ui'
import { PageHeader } from './AppLayout'

function Gauge({ label, chars, px, max, minChars, maxChars }: { label: string; chars: number; px: number; max: number; minChars: number; maxChars: number }) {
  const pct = (px / max) * 100
  const color = px > max ? '#d1435b' : chars < minChars ? '#c98a0b' : '#1f9d6b'
  const msg = px > max ? 'Too long — will be truncated' : chars < minChars ? 'A bit short' : 'Looks good'
  return (
    <div className="mt-2">
      <Meter value={pct} color={color} />
      <div className="mt-1.5 flex justify-between text-[11px]"><span style={{ color }}>{msg}</span><span className="text-ash">{chars} chars · {px}/{max}px · ideal {minChars}–{maxChars}</span></div>
    </div>
  )
}

export default function SerpPreview() {
  const [title, setTitle] = useState('SEO Audit Tool — Find & Fix Issues in Seconds | Rankora')
  const [desc, setDesc] = useState('Run a free 27-point SEO audit on any page. Get a clear score, prioritized fixes and keyword ideas — no signup required. Start improving your rankings today.')
  const [url, setUrl] = useState('https://rankora.app/tools/seo-audit')
  const [site, setSite] = useState('Rankora')
  const [image, setImage] = useState('https://rankora.app/og/seo-audit.png')
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [copied, setCopied] = useState(false)

  const tPx = useMemo(() => pixelWidth(title, TITLE_FONT), [title])
  const dPx = useMemo(() => pixelWidth(desc, DESC_FONT), [desc])
  const mobile = device === 'mobile'
  const shownTitle = truncateToPx(title || 'Page title', TITLE_FONT, mobile ? 520 : TITLE_MAX_PX)
  const shownDesc = truncateToPx(desc || 'Meta description', DESC_FONT, mobile ? 680 : DESC_MAX_PX)
  let host = '', crumbs: string[] = []
  try { const u = new URL(url); host = u.hostname; crumbs = u.pathname.split('/').filter(Boolean) } catch { host = url }

  const code = `<title>${escapeAttr(title)}</title>
<meta name="description" content="${escapeAttr(desc)}" />
<link rel="canonical" href="${escapeAttr(url)}" />

<!-- Open Graph -->
<meta property="og:type" content="website" />
<meta property="og:site_name" content="${escapeAttr(site)}" />
<meta property="og:title" content="${escapeAttr(title)}" />
<meta property="og:description" content="${escapeAttr(desc)}" />
<meta property="og:url" content="${escapeAttr(url)}" />
<meta property="og:image" content="${escapeAttr(image)}" />

<!-- Twitter / X -->
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeAttr(title)}" />
<meta name="twitter:description" content="${escapeAttr(desc)}" />
<meta name="twitter:image" content="${escapeAttr(image)}" />`

  return (
    <>
      <PageHeader title="SERP Preview & Meta Generator" sub="See exactly how your page appears in Google, with pixel-based length checks, then copy production-ready tags." />
      <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
        <div className="card-line space-y-5 self-start p-5">
          <div>
            <label className="label" htmlFor="sp-t">SEO title</label>
            <input id="sp-t" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Gauge label="title" chars={title.length} px={tPx} max={TITLE_MAX_PX} minChars={30} maxChars={60} />
          </div>
          <div>
            <label className="label" htmlFor="sp-d">Meta description</label>
            <textarea id="sp-d" rows={4} className="input resize-none" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <Gauge label="desc" chars={desc.length} px={dPx} max={DESC_MAX_PX} minChars={120} maxChars={160} />
          </div>
          <div>
            <label className="label" htmlFor="sp-u">URL</label>
            <input id="sp-u" className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="sp-s">Site name</label><input id="sp-s" className="input" value={site} onChange={(e) => setSite(e.target.value)} /></div>
            <div><label className="label" htmlFor="sp-i">OG image URL</label><input id="sp-i" className="input" value={image} onChange={(e) => setImage(e.target.value)} /></div>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="card-line p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[18px]">Google preview</h3>
              <div className="flex gap-1 rounded-pill bg-paper p-1">
                {([['desktop', Monitor], ['mobile', Smartphone]] as const).map(([d, I]) => (
                  <button key={d} onClick={() => setDevice(d)} className={`flex items-center gap-1.5 rounded-pill px-3 py-1 text-xs font-medium capitalize ${device === d ? 'bg-white text-iris shadow-[var(--shadow-soft)]' : 'text-slate'}`}><I size={13} />{d}</button>
                ))}
              </div>
            </div>
            <div className="grid-dots rounded-card bg-paper p-4 md:p-8">
              <div className={`mx-auto rounded-card bg-white p-5 font-[Arial] shadow-[var(--shadow-soft)] transition-all ${mobile ? 'max-w-[390px]' : 'max-w-[650px]'}`}>
                <div className="flex items-center gap-3">
                  <div className="grid size-7 place-items-center rounded-full bg-mistv text-[11px] font-bold text-amethyst">{(site || host || 'S')[0]?.toUpperCase()}</div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-[14px] text-[#202124]">{site || host}</div>
                    <div className="truncate text-[12px] text-[#4d5156]">{host}{crumbs.length ? ' › ' + crumbs.join(' › ') : ''}</div>
                  </div>
                  <MoreVertical size={16} className="text-[#5f6368]" />
                </div>
                <div className={`mt-2 text-[#1a0dab] hover:underline ${mobile ? 'text-[18px] leading-6' : 'text-[20px] leading-[26px]'}`}>{shownTitle}</div>
                <div className={`mt-1 text-[14px] leading-[22px] text-[#4d5156] ${mobile ? 'line-clamp-3' : 'line-clamp-2'}`}>{shownDesc}</div>
              </div>
            </div>
          </div>

          <div className="card-line p-5">
            <h3 className="mb-4 text-[18px]">Social share preview</h3>
            <div className="mx-auto max-w-[520px] overflow-hidden rounded-card ring-1 ring-mist">
              <div className="beam relative grid aspect-[1.91/1] place-items-center">
                <img src={image} alt="" className="absolute inset-0 size-full object-cover" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />
                <span className="relative rounded-card bg-white/85 px-3 py-1.5 text-xs font-medium text-iris">1200 × 630 recommended</span>
              </div>
              <div className="bg-paper p-3.5">
                <div className="text-[11px] uppercase text-ash">{host}</div>
                <div className="mt-0.5 line-clamp-1 text-sm font-bold text-iris">{title}</div>
                <div className="line-clamp-1 text-xs text-slate">{desc}</div>
              </div>
            </div>
          </div>

          <div className="card-line overflow-hidden">
            <div className="flex items-center justify-between border-b border-mist px-5 py-3">
              <h3 className="text-[18px]">Generated tags</h3>
              <button onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="btn btn-quiet btn-sm">
                {copied ? <><Check size={14} />Copied</> : <><Copy size={14} />Copy</>}
              </button>
            </div>
            <pre className="scroll-thin overflow-auto whitespace-pre-wrap break-words bg-iris p-5 text-[12.5px] leading-6 text-[#e4dcff]"><code>{code}</code></pre>
          </div>
        </div>
      </div>
    </>
  )
}
