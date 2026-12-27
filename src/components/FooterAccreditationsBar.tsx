import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { mergeAccreditations } from '@/components/accreditationsData'
import { usePartners } from '@/features/content/useContent'

export function FooterAccreditationsBar() {
  const { data: dbPartners = [] } = usePartners(false)
  const items = useMemo(() => mergeAccreditations(dbPartners), [dbPartners])

  const renderBadge = (item: (typeof items)[number], keySuffix = '') => {
    const isAccred = item.kind === 'accreditation'
    return (
      <div
        key={`${item.id}${keySuffix}`}
        className={`flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 transition ${
          isAccred
            ? 'bg-gold-400/12 text-gold-200 ring-gold-400/40'
            : 'bg-white/6 text-navy-100 ring-white/12 hover:bg-white/10'
        }`}
      >
        <span className="surface-logo-plate flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white p-0.5 [&_img]:h-5 [&_img]:w-5 [&_svg]:h-4.5 [&_svg]:w-4.5">
          {item.logo}
        </span>
        <div className="leading-tight">
          <span className="block whitespace-nowrap text-[11px] font-bold text-white">{item.nameAr}</span>
          {isAccred && (
            <span className="block whitespace-nowrap text-[9px] font-semibold text-gold-300">اعتماد رسمي</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="border-b border-white/10 bg-navy-900/75">
      <div className="mx-auto max-w-7xl space-y-3 px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-gold-400" />
            <p className="text-xs font-extrabold text-gold-300 sm:text-sm">
              اعتماداتنا الرسمية وبروتوكولات التعاون وشركاء المسار المهني
            </p>
          </div>
          <Link
            to="/certificates"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-navy-100 transition hover:text-gold-300"
          >
            <span>الشهادات والاعتمادات</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Desktop: Clean wrapped grid */}
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          {items.map((item) => renderBadge(item))}
        </div>

        {/* Mobile: Smooth auto-scrolling marquee */}
        <div className="relative overflow-hidden md:hidden" dir="ltr">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-navy-900 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-navy-900 to-transparent" />
          <div className="flex w-max animate-marquee-slow items-center gap-2 hover:[animation-play-state:paused]">
            {[...items, ...items].map((item, idx) => (
              <div key={`${item.id}-m-${idx}`} dir="rtl">
                {renderBadge(item, `-m-${idx}`)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
