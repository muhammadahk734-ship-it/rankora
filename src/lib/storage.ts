import { useSyncExternalStore } from 'react'
import type { AuditResult } from './api'

export interface AuditRecord { id: string; url: string; host: string; score: number; at: string; result: AuditResult }
export interface SavedKeyword { keyword: string; interest: number; difficulty: number; intent: string; savedAt: string }
export interface DraftRecord { id: string; title: string; keyword: string; score: number; words: number; at: string }

interface State { audits: AuditRecord[]; keywords: SavedKeyword[]; drafts: DraftRecord[] }
const BASE = 'rankora:v1'
const empty: State = { audits: [], keywords: [], drafts: [] }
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
  clearAll() { set(empty) },
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => sel(state))
}
