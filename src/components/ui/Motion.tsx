import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface RevealProps {
  children: ReactNode
  delay?: number
  className?: string
}

export function Reveal({ children, delay = 0, className }: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.4, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface InteractiveCardProps {
  children: ReactNode
  className?: string
  tone?: 'default' | 'gold'
}

export function InteractiveCard({ children, className, tone = 'default' }: InteractiveCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn(
        'rounded-2xl p-5 sm:p-6 transition-shadow duration-200 hover:shadow-lift',
        tone === 'gold'
          ? 'border border-gold-200 bg-gold-50/90 backdrop-blur-xs shadow-soft'
          : 'border border-navy-100/80 bg-white/95 backdrop-blur-xs shadow-soft hover:border-gold-300/80',
        className
      )}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedProgress({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between text-xs font-semibold text-navy-700">
          <span>{label}</span>
          <span className="tabular-nums">{pct}%</span>
        </div>
      )}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-l from-gold-400 via-gold-500 to-navy-700"
        />
      </div>
    </div>
  )
}
