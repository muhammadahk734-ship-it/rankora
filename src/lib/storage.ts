import { useSyncExternalStore } from 'react'
import type { AuditResult } from './api'

export interface AuditRecord { id: string; url: string; host: string; score: number; at: string; result: AuditResult }
export interface SavedKeyword { keyword: string; interest: number; difficulty: number; intent: string; savedAt: string }
export interface DraftRecord { id: string; title: string; keyword: string; score: number; words: number; at: string }
export interface RankPoint { at: string; pos: number | null; url: string | null; source: string; depth: number }
export interface TrackedKeyword { keyword: string; addedAt: string; history: RankPoint[] }
export interface RankProject { domain: string; gl: string; keywords: TrackedKeyword[] }
export interface TaskRecord { id: string; text: string; done: boolean; source?: string; at: string }

interface State { audits: AuditRecord[]; keywords: SavedKeyword[]; drafts: DraftRecord[]; tasks: TaskRecord[]; rank: RankProject }
const BASE = 'rankora:v1'
const empty: State = { audits: [], keywords: [], drafts: [], tasks: [], rank: { domain: '', gl: 'us', keywords: [] } }
/** Guests keep the original key; each signed-in account gets its own. */
let KEY = BASE

function load(): State {
  try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return empty }
}
let state: State = load()
const subs = new Set<() => void>()
function set(next: Partial<State>) {
  state = { ...state, ...next }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota: drop oldest */ state.audits = state.audits.slice(0, 10) }
  subs.forEach((f) => f())
}

export const store = {
  /** Switch saved data to a signed-in user's space (null = guest). */
  setUser(id: string | null) {
    const next = id ? `${BASE}:u:${id}` : BASE
    if (next === KEY) return
    KEY = next
    state = load()
    subs.forEach((f) => f())
  },
  addAudit(result: AuditResult) {
    const host = new URL(result.finalUrl).hostname
    const rec: AuditRecord = { id: crypto.randomUUID(), url: result.finalUrl, host, score: result.score, at: result.fetchedAt, result }
    set({ audits: [rec, ...state.audits].slice(0, 30) })
    return rec
  },
  removeAudit(id: string) { set({ audits: state.audits.filter((a) => a.id !== id) }) },
  toggleKeyword(k: Omit<SavedKeyword, 'savedAt'>) {
    const exists = state.keywords.some((x) => x.keyword === k.keyword)
    set({ keywords: exists ? state.keywords.filter((x) => x.keyword !== k.keyword) : [{ ...k, savedAt: new Date().toISOString() }, ...state.keywords] })
  },
  saveDraft(d: Omit<DraftRecord, 'id' | 'at'>) {
    set({ drafts: [{ ...d, id: crypto.randomUUID(), at: new Date().toISOString() }, ...state.drafts].slice(0, 30) })
  },
  addTask(text: string, source?: string) {
    const t = text.trim()
    if (!t || state.tasks.some((x) => x.text === t && !x.done)) return
    set({ tasks: [{ id: crypto.randomUUID(), text: t, done: false, source, at: new Date().toISOString() }, ...state.tasks].slice(0, 100) })
  },
  toggleTask(id: string) { set({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }) },
  removeTask(id: string) { set({ tasks: state.tasks.filter((t) => t.id !== id) }) },
  setRankProject(domain: string, gl: string) { set({ rank: { ...state.rank, domain, gl } }) },
  trackKeywords(list: string[]) {
    const have = new Set(state.rank.keywords.map((k) => k.keyword))
    const add = [...new Set(list.map((k) => k.trim().toLowerCase().replace(/\s+/g, ' ')).filter((k) => k && !have.has(k)))].slice(0, 200)
    set({ rank: { ...state.rank, keywords: [...state.rank.keywords, ...add.map((keyword) => ({ keyword, addedAt: new Date().toISOString(), history: [] }))] } })
    return add.length
  },
  untrackKeyword(keyword: string) { set({ rank: { ...state.rank, keywords: state.rank.keywords.filter((k) => k.keyword !== keyword) } }) },
  addRankPoint(keyword: string, p: RankPoint) {
    set({ rank: { ...state.rank, keywords: state.rank.keywords.map((k) => (k.keyword === keyword ? { ...k, history: [...k.history, p].slice(-90) } : k)) } })
  },
  clearAll() { set(empty) },
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => sel(state))
}
