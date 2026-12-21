/**
 * AI features powered by Google Gemini (free tier works). Set GEMINI_API_KEY on the server
 * (free key: aistudio.google.com → Get API key). The key never reaches the browser.
 * GEMINI_MODEL picks the model; by default we use Google's "latest Flash" alias and fall back to 2.5 Flash.
 */

export type AiTask = 'chat' | 'report' | 'brief' | 'meta' | 'fixes'
export interface ChatMessage { role: 'user' | 'assistant'; text: string }
export interface AiRequest { task: AiTask; messages?: ChatMessage[]; context?: string; input?: Record<string, string> }

export const AI_ENABLED = () => Boolean(process.env.GEMINI_API_KEY)
const MODELS = () => [...new Set([process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'].filter(Boolean) as string[])]
const API = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta/models'

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n)

const BASE = `You are Rankora AI, a senior SEO strategist inside the Rankora SEO app (site audits, keyword research, rank tracking, content optimizer).
Write in clear, friendly, plain English for business owners and marketers. Be specific and practical: name the exact page element, keyword or fix.
Use Markdown: short headings (##), bullet lists, **bold** for key actions, and tables when comparing items. No HTML.
Only use numbers that appear in the provided data; never invent search volumes, rankings or traffic. If data is missing, say what to run in Rankora to get it.
Stay on SEO, content, websites and digital marketing. Politely decline unrelated requests.`

const TASKS: Record<AiTask, { system: string; build: (r: AiRequest) => string; maxTokens: number; temperature: number }> = {
  chat: {
    system: BASE,
    build: () => '',
    maxTokens: 2048, temperature: 0.6,
  },
  report: {
    system: BASE + `\nYou write complete SEO reports that a client can read without the app.`,
    build: (r) => `Write a full SEO report for ${clip(r.input?.site, 200) || 'this website'}${r.input?.audience ? ` for ${clip(r.input.audience, 200)}` : ''}.
Structure:
## Executive summary (3–5 sentences: overall health, biggest risk, biggest opportunity)
## Scorecard (table: area, score, status)
## Top issues to fix (ordered by impact; for each: what's wrong, why it matters, exactly how to fix, effort Low/Medium/High)
## Keyword opportunities (only if keyword data is given: which to target first and which page should target each)
## Rankings (only if rank data is given: what moved and what to do)
## 30-day action plan (Week 1–4 checklist)
## What to measure next
Rankora data:\n${clip(r.context, 24000)}`,
    maxTokens: 4096, temperature: 0.4,
  },
  fixes: {
    system: BASE + `\nYou explain audit findings and give copy-paste fixes (HTML snippets in code blocks when useful).`,
    build: (r) => `Explain the problems in this page audit in order of impact and give the exact fix for each, with example code or rewritten text.
End with a short checklist. Audit:\n${clip(r.context, 20000)}`,
    maxTokens: 3072, temperature: 0.4,
  },
  brief: {
    system: BASE + `\nYou write content briefs that a writer can follow to create a page that ranks.`,
    build: (r) => `Create a content brief for the keyword "${clip(r.input?.keyword, 200)}"${r.input?.intent ? ` (search intent: ${clip(r.input.intent, 40)})` : ''}.
Include: search intent and what the searcher wants; 3 title options (≤ 60 characters); a meta description (≤ 155 characters); a URL slug;
a full outline with H2/H3 headings and what each section must cover; related terms and questions to include; recommended word count; internal-link and FAQ ideas.
${r.context ? `Related keywords from Rankora:\n${clip(r.context, 6000)}` : ''}`,
    maxTokens: 3072, temperature: 0.6,
  },
  meta: {
    system: BASE,
    build: (r) => `Suggest better SEO titles and meta descriptions for this page.
Target keyword: "${clip(r.input?.keyword, 200) || 'not given'}". Current title: "${clip(r.input?.title, 300)}".
Page content (excerpt):\n${clip(r.context, 8000)}
Give 5 title options (≤ 60 characters, keyword near the start) and 3 meta descriptions (140–155 characters, with a clear benefit and call to action) as two numbered lists, each followed by its character count in brackets.
Then add 3 short tips to improve this draft for the keyword.`,
    maxTokens: 1536, temperature: 0.8,
  },
}

export function buildRequest(r: AiRequest) {
  const t = TASKS[r.task]
  const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
  if (r.task === 'chat') {
    const msgs = (r.messages || []).slice(-16).filter((m) => m && m.text)
    msgs.forEach((m, i) => {
      let text = clip(m.text, 6000)
      if (i === msgs.length - 1 && r.context) text = `My Rankora data (use it when relevant):\n${clip(r.context, 20000)}\n\nMy question: ${text}`
      contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text }] })
    })
  } else {
    contents.push({ role: 'user', parts: [{ text: t.build(r) }] })
  }
  return {
    systemInstruction: { parts: [{ text: t.system }] },
    contents,
    generationConfig: { temperature: t.temperature, maxOutputTokens: t.maxTokens },
  }
}

export function validate(body: any): AiRequest | string {
  const task = body?.task as AiTask
  if (typeof task !== 'string' || !Object.hasOwn(TASKS, task)) return 'Unknown AI task.'
  if (task === 'chat') {
    const m = body.messages
    if (!Array.isArray(m) || !m.length || m[m.length - 1]?.role !== 'user' || !String(m[m.length - 1]?.text || '').trim()) return 'Type a question first.'
  }
  if (task === 'brief' && !String(body.input?.keyword || '').trim()) return 'Enter a keyword for the brief.'
  if ((task === 'report' || task === 'fixes') && !String(body.context || '').trim()) return 'Run an audit or save some keywords first, so the AI has data to work with.'
  if (task === 'meta' && !String(body.context || '').trim() && !String(body.input?.title || '').trim()) return 'Write a title or some content first.'
  return { task, messages: body.messages, context: body.context, input: body.input }
}

export class AiError extends Error { constructor(message: string, public status = 502) { super(message) } }

function friendly(status: number, body: string): AiError {
  if (status === 429) return new AiError('The AI is busy right now (the free Gemini quota was reached). Wait a minute and try again.', 429)
  if (status === 400 && /API key/i.test(body)) return new AiError('The Gemini API key is invalid. Check GEMINI_API_KEY in the server settings.', 503)
  if (status === 403) return new AiError('The Gemini API key isn’t allowed to use this model. Check the key in Google AI Studio.', 503)
  if (status === 503 || status === 500 || status === 504) return new AiError('Google’s AI is overloaded right now. Please try again in a minute.', 503)
  return new AiError(`The AI service returned an error (${status}). Try again in a moment.`)
}

/** Everything must finish inside the host's function limit (Vercel: 60 s). */
const TOTAL_MS = Number(process.env.AI_TIME_LIMIT_MS) || 52_000
const FIRST_TOKEN_MS = 20_000

function timeoutSignal(parent: AbortSignal | undefined, ms: number) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(new Error('timeout')), Math.max(1, ms))
  const onAbort = () => ctrl.abort(parent?.reason)
  parent?.addEventListener('abort', onAbort, { once: true })
  return { signal: ctrl.signal, done: () => { clearTimeout(t); parent?.removeEventListener('abort', onAbort) } }
}

/** Streams the answer as plain-text chunks. Retries busy models and falls back to faster ones,
 *  always finishing before the function time limit. */
export async function* streamAi(r: AiRequest, signal?: AbortSignal): AsyncGenerator<string> {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new AiError('AI isn’t set up yet: add GEMINI_API_KEY to the server.', 503)
  const started = Date.now()
  const left = () => TOTAL_MS - (Date.now() - started)
  const base = buildRequest(r)
  let lastStatus = 0, lastBody = ''
  let slow = false

  for (const model of MODELS()) {
    let thinkingOff = true   // answer directly (much faster); dropped if a model refuses the setting
    for (let attempt = 0; attempt < 3; attempt++) {
      if (left() < 6_000) break
      const body = thinkingOff ? { ...base, generationConfig: { ...base.generationConfig, thinkingConfig: { thinkingBudget: 0 } } } : base
      const t = timeoutSignal(signal, Math.min(FIRST_TOKEN_MS, left() - 2_000))
      let res: Response
      try {
        res = await fetch(`${API}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
          method: 'POST', signal: t.signal, body: JSON.stringify(body),
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        })
      } catch (e: any) {
        t.done()
        if (signal?.aborted) throw e
        if (t.signal.aborted) { slow = true; break } // too slow to start: try a faster model
        lastStatus = 502
        continue
      }
      if (!res.ok || !res.body) {
        t.done()
        lastStatus = res.status
        lastBody = await res.text().catch(() => '')
        if (res.status === 400 && thinkingOff && /thinking/i.test(lastBody)) { thinkingOff = false; attempt--; continue }
        if (res.status === 500 || res.status === 503 || res.status === 504) { if (attempt === 0) await new Promise((ok) => setTimeout(ok, 800)); else break; continue }
        if (res.status === 404 || res.status === 429) break
        throw friendly(res.status, lastBody) // 400/403: the same error would repeat on every model
      }

      // Read the stream. No text before the first-token timer fires → abandon this model.
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = '', any = false, blocked = ''
      let firstTimer = true
      try {
        for (;;) {
          const budget = any ? left() - 1_500 : Math.min(FIRST_TOKEN_MS, left() - 2_000)
          let timer: ReturnType<typeof setTimeout> | undefined
          const step = await Promise.race([
            reader.read(),
            new Promise<'late'>((ok) => { timer = setTimeout(() => ok('late'), Math.max(1, budget)) }),
          ])
          clearTimeout(timer)
          if (step === 'late') {
            reader.cancel().catch(() => {})
            if (!any) { slow = true; break }
            yield '\n\n_(The answer was shortened to fit the time limit. Ask me to continue.)_'
            return
          }
          if (step.done) break
          if (firstTimer) { firstTimer = false; t.done() }
          buf += dec.decode(step.value, { stream: true })
          let i: number
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
            if (!line.startsWith('data:')) continue
            try {
              const j = JSON.parse(line.slice(5))
              if (j.promptFeedback?.blockReason) blocked = j.promptFeedback.blockReason
              const c = j.candidates?.[0]
              if (c?.finishReason === 'SAFETY') blocked = 'SAFETY'
              const text = (c?.content?.parts || []).map((p: any) => (p.thought ? '' : p.text || '')).join('')
              if (text) { any = true; yield text }
            } catch { /* partial or keep-alive line */ }
          }
        }
      } catch (e: any) {
        if (signal?.aborted) throw e
        if (any) throw new AiError('The AI connection dropped mid-answer. Try again.')
        slow = slow || t.signal.aborted
      } finally { t.done() }
      if (any) return
      if (blocked) throw new AiError('The AI declined to answer that. Try rephrasing your question.')
      break // empty or too slow: next model
    }
  }
  if (slow) throw new AiError('Google’s AI is responding slowly right now. Please try again in a minute.', 503)
  if (lastStatus === 502 || !lastStatus) throw new AiError('Couldn’t reach the AI service. Try again in a moment.')
  throw friendly(lastStatus, lastBody)
}
