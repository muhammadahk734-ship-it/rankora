import { ArrowRight, Bot } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { AiLaunch } from '../pages/app/AiAssistant'

/** A slim banner that opens the AI Assistant with a task already filled in. */
export function AiCta({ title, sub, label, launch, className = '' }: { title: string; sub: string; label: string; launch: AiLaunch; className?: string }) {
  const nav = useNavigate()
  return (
    <div className={`flex flex-wrap items-center gap-4 rounded-card border border-violet/25 bg-gradient-to-r from-mistv via-white to-mistv p-4 print:hidden ${className}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-card bg-gradient-to-br from-violet to-amethyst text-white shadow-sm"><Bot size={19} /></span>
      <div className="min-w-0 flex-1"><div className="font-semibold text-iris">{title}</div><div className="text-[13px] text-slate">{sub}</div></div>
      <button onClick={() => nav('/app/ai', { state: launch })} className="btn btn-primary btn-sm">{label}<ArrowRight size={15} /></button>
    </div>
  )
}
