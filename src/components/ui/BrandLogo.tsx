import { cn } from '@/lib/utils'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  priority?: boolean
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-10 w-10 p-1',
  md: 'h-11 w-11 sm:h-12 sm:w-12 p-1.5',
  lg: 'h-16 w-16 p-2',
  xl: 'h-32 w-32 sm:h-40 sm:w-40 md:h-44 md:w-44 p-3',
}

/**
 * Official EPT Academy logo inside a tight circular white plate
 * so dark-navy lettering stays crisp on both light and dark navy surfaces.
 */
export function BrandLogo({ size = 'md', className, priority = false }: BrandLogoProps) {
  return (
    <span
      className={cn(
        'surface-logo-plate inline-flex shrink-0 items-center justify-center rounded-full bg-white shadow-[0_6px_22px_-6px_rgba(0,0,0,0.45)] ring-2 ring-gold-400/55',
        SIZE_CLASSES[size],
        className
      )}
    >
      <img
        src="/brand/ept-academy-logo.png"
        alt="EPT Academy"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className="h-full w-full object-contain"
      />
    </span>
  )
}
