import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CollapsibleSectionProps {
  title: string
  subtitle?: string
  badge?: string | number
  icon?: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onToggle?: (next: boolean) => void
  className?: string
  children: ReactNode
}

export function CollapsibleSection({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  className,
  children,
}: CollapsibleSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen

  function toggle() {
    const next = !isOpen
    if (controlledOpen === undefined) setInternalOpen(next)
    onToggle?.(next)
  }

  return (
    <div className={cn('rounded-2xl border border-navy-100 bg-white shadow-xs transition-all', className)}>
      <button
        type="button"
        onClick={toggle}
        className="group flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-right transition-all duration-200 hover:bg-navy-50/40"
      >
        <div className="flex items-center gap-3">
          {icon && (
            <div className="rounded-xl bg-navy-900 p-2 text-gold-400 transition-transform duration-200 group-hover:scale-105">
              {icon}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-navy-900 group-hover:text-navy-700">{title}</h2>
              {badge !== undefined && (
                <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-bold text-navy-900">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-navy-500">{subtitle}</p>}
          </div>
        </div>
        <ChevronDown
          className={cn(
            'h-5 w-5 shrink-0 text-navy-500 transition-transform duration-200 group-hover:text-gold-600',
            isOpen && 'rotate-180 text-gold-600',
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-navy-100 p-4 sm:p-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
