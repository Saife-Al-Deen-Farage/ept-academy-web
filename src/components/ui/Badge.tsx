import type { ReactNode } from 'react'
import { Crown } from 'lucide-react'
import { cn } from '@/lib/utils'

type BadgeTone = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed' | 'neutral' | 'gold' | 'navy'

const toneClasses: Record<BadgeTone, string> = {
  pending: 'bg-amber-50 text-amber-800 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  completed: 'bg-sky-50 text-sky-800 ring-sky-200',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
  neutral: 'bg-navy-50 text-navy-700 ring-navy-100',
  gold: 'bg-gold-100 text-gold-800 ring-gold-300',
  navy: 'bg-navy-700 text-white ring-navy-700',
}

const defaultLabels: Partial<Record<BadgeTone, string>> = {
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  completed: 'مكتمل',
  rejected: 'مرفوض',
  cancelled: 'ملغي',
}

export function StatusBadge({ status, label, className }: { status: BadgeTone; label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        toneClasses[status],
        className
      )}
    >
      {label ?? defaultLabels[status] ?? ''}
    </span>
  )
}

export function Pill({ children, tone = 'neutral', className }: { children: ReactNode; tone?: BadgeTone; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  )
}

/** Gold membership badge for comprehensive-scholarship students. */
export function GoldBadge({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-l from-gold-300 via-gold-400 to-gold-500 font-bold text-navy-950 shadow-[0_0_0_1px_rgb(160_86_14/0.35)]',
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        className
      )}
      title="عضوية ذهبية — طالب المنحة الشاملة"
    >
      <Crown className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {compact ? 'ذهبي' : 'عضوية ذهبية'}
    </span>
  )
}
