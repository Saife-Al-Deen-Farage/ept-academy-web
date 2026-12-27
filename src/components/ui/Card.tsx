import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  tone?: 'default' | 'navy' | 'gold' | 'flat'
  padded?: boolean
}

const toneClasses = {
  default: 'border border-navy-100/90 bg-white shadow-soft transition-colors',
  navy: 'border border-navy-800 bg-navy-800 text-white shadow-lift',
  gold: 'border border-gold-300/80 bg-gold-50 shadow-soft',
  flat: 'border border-navy-100/90 bg-white',
}

export function Card({ className, children, tone = 'default', padded = true, ...props }: CardProps) {
  return (
    <div className={cn('rounded-2xl', toneClasses[tone], padded && 'p-5 sm:p-6', className)} {...props}>
      {children}
    </div>
  )
}
