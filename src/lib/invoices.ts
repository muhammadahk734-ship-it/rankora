import { useEffect, useState } from 'react'
import type { Billing, PlanId } from '../../server/plans'
import { channelName, dbMode, supabase } from './supabase'

/** Test-mode receipts: from the database in database mode, otherwise saved in this browser. */
export interface Invoice { id: string; plan: PlanId; billing: Billing; amount: number; brand: string; last4: string; at: string }

const invKey = (uid: string) => `rankora:invoices:${uid}`
export function listInvoices(uid: string): Invoice[] {
  try { return JSON.parse(localStorage.getItem(invKey(uid)) || '[]') } catch { return [] }
}
export function addInvoice(uid: string, inv: Omit<Invoice, 'id' | 'at'>): Invoice {
  const full: Invoice = { ...inv, id: `RK-${Date.now().toString(36).toUpperCase()}`, at: new Date().toISOString() }
  try { localStorage.setItem(invKey(uid), JSON.stringify([full, ...listInvoices(uid)].slice(0, 50))) } catch { /* ignore */ }
  return full
}

export function useInvoices(uid: string | undefined): Invoice[] {
  const [list, setList] = useState<Invoice[]>(() => (uid && !dbMode() ? listInvoices(uid) : []))
  useEffect(() => {
    if (!uid) return
    if (!supabase || !dbMode()) { setList(listInvoices(uid)); return }
    const load = () => supabase!.from('invoices').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setList((data ?? []).map((r: any) => ({ id: r.id, plan: r.plan, billing: r.billing, amount: Number(r.amount), brand: r.brand, last4: r.last4, at: r.created_at }))))
    load()
    const ch = supabase.channel(channelName(`invoices:${uid}`)).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'invoices', filter: `user_id=eq.${uid}` }, () => { load() }).subscribe()
    return () => { supabase!.removeChannel(ch) }
  }, [uid])
  return list
}
