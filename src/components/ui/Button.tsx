import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cn } from '@/lib/utils'

export type ButtonVariant = 'primary' | 'gold' | 'outline' | 'ghost' | 'danger' | 'success' | 'light'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-navy-700 text-white hover:bg-navy-800 hover:shadow-[0_10px_22px_-8px_rgba(11,44,113,0.5)] active:bg-navy-900 disabled:bg-navy-300',
  gold: 'bg-gold-400 text-navy-950 hover:bg-gold-300 hover:shadow-[0_10px_24px_-6px_rgba(246,188,51,0.55)] active:bg-gold-500 disabled:bg-gold-200 disabled:text-navy-400',
  outline:
    'border border-navy-200 bg-white text-navy-800 hover:border-gold-400 hover:bg-navy-50/60 hover:shadow-[0_6px_16px_-6px_rgba(11,44,113,0.18)] disabled:opacity-50',
  ghost: 'text-navy-700 hover:bg-navy-50 disabled:opacity-50',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 hover:shadow-[0_8px_20px_-6px_rgba(225,29,72,0.45)] disabled:opacity-50',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-[0_8px_20px_-6px_rgba(5,150,105,0.45)] disabled:opacity-50',
  light: 'surface-dark-only bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20 hover:ring-gold-300/60 disabled:opacity-50',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm rounded-lg',
  md: 'h-11 px-5 text-sm rounded-xl',
  lg: 'h-12 px-7 text-base rounded-xl',
}

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(
    'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:cursor-not-allowed',
    variantClasses[variant],
    sizeClasses[size],
    className
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', loading, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      )}
      {children}
    </button>
  )
)
Button.displayName = 'Button'

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant
  size?: ButtonSize
}

/** A router link that looks like a button (avoids nesting <button> inside <a>). */
export function ButtonLink({ variant = 'primary', size = 'md', className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />
}
