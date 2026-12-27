import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, BadgeCheck, ExternalLink, Handshake, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { mergeAccreditations } from '@/components/accreditationsData'
import { ButtonLink } from '@/components/ui/Button'
import { usePartners } from '@/features/content/useContent'
import { isInternalUrl } from '@/lib/utils'

type FilterKind = 'all' | 'accreditation' | 'partner'

const FILTER_TABS: Array<{ id: FilterKind; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'accreditation', label: 'الاعتمادات الرسمية' },
  { id: 'partner', label: 'بروتوكولات التعاون والمنصات' },
]

export function AccreditationsSection() {
  const { data: dbPartners = [] } = usePartners(false)
  const [filter, setFilter] = useState<FilterKind>('all')

  const allItems = useMemo(() => mergeAccreditations(dbPartners), [dbPartners])
  const visibleItems = useMemo(
    () => (filter === 'all' ? allItems : allItems.filter((item) => item.kind === filter)),
    [allItems, filter]
  )

  const accredCount = allItems.filter((i) => i.kind === 'accreditation').length
  const partnerCount = allItems.filter((i) => i.kind === 'partner').length

  return (
    <section
      id="accreditations"
      className="relative overflow-hidden rounded-3xl border border-gold-300/60 bg-white p-6 shadow-soft sm:p-8 lg:p-10"
    >
      <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-gold-400/10 blur-3xl" />

      <div className="relative space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-100 px-3 py-1 text-xs font-bold text-gold-800 ring-1 ring-inset ring-gold-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              اعتمادات وبروتوكولات تعاون رسمية
            </span>
            <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-3xl">
              جهات الاعتماد وشركاء التعاون وسوق العمل
            </h2>
            <p className="text-xs leading-relaxed text-navy-600 sm:text-sm">
              نؤهل طلابنا وفق معايير عالمية عبر مسارات معتمدة من كبرى الشركات الدولية، وبروتوكولات تعاون تدريبية،
              ومواءمة مباشرة مع أشهر منصات العمل الحر والتوظيف.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-gold-300">
              <BadgeCheck className="h-4 w-4" />
              {accredCount} اعتمادات دولية
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-navy-50 px-3 py-2 text-navy-800 ring-1 ring-navy-100">
              <Handshake className="h-4 w-4 text-gold-600" />
              {partnerCount} شريك وبروتوكول
            </span>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`relative rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  active ? 'text-navy-950' : 'text-navy-600 hover:bg-navy-50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="accred-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gold-400 shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* Cards Grid */}
        <motion.div
          layout
          className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        >
          {visibleItems.map((item, idx) => {
            const isAccred = item.kind === 'accreditation'
            const cardInner = (
              <>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isAccred
                      ? 'bg-gold-100 text-gold-800 ring-1 ring-gold-300/80'
                      : 'bg-navy-50 text-navy-700 ring-1 ring-navy-100'
                  }`}
                >
                  {item.badgeLabel}
                </span>

                <div className="surface-logo-plate flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs ring-1 ring-navy-100/80 transition-transform duration-200 group-hover:scale-110">
                  {item.logo}
                </div>

                <div className="space-y-0.5">
                  <p className="text-sm font-extrabold text-navy-950">{item.nameAr}</p>
                  {item.nameEn !== item.nameAr && (
                    <p className="text-[11px] font-semibold text-navy-500" dir="ltr">
                      {item.nameEn}
                    </p>
                  )}
                  <p className="line-clamp-2 text-[11px] leading-snug text-navy-500">{item.subtitle}</p>
                </div>

                {item.url && (
                  <span className="mt-auto inline-flex items-center gap-1 pt-1 text-[11px] font-bold text-navy-700 group-hover:text-gold-600">
                    <span>التفاصيل</span>
                    <ExternalLink className="h-3 w-3" />
                  </span>
                )}
              </>
            )

            const wrapperClass = `group flex flex-col items-center gap-2.5 rounded-2xl border p-4 text-center shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lift ${
              isAccred
                ? 'border-gold-300/75 bg-white hover:border-gold-400'
                : 'border-navy-100 bg-white hover:border-gold-300'
            }`

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.25) }}
              >
                {item.url ? (
                  isInternalUrl(item.url) ? (
                    <Link to={item.url} className={`${wrapperClass} h-full`}>
                      {cardInner}
                    </Link>
                  ) : (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${wrapperClass} h-full`}
                    >
                      {cardInner}
                    </a>
                  )
                ) : (
                  <div className={`${wrapperClass} h-full`}>{cardInner}</div>
                )}
              </motion.div>
            )
          })}
        </motion.div>

        {/* Footer CTA Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-navy-100 bg-navy-950 px-5 py-4 text-white">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-gold-300">جاهز للحصول على شهادتك الموثقة بكود QR؟</p>
            <p className="text-xs text-navy-200">
              تصفح الامتحانات الدولية والشهادات المعتمدة وأضفها مباشرة إلى ملفك على LinkedIn ومنصات العمل الحر.
            </p>
          </div>
          <ButtonLink to="/certificates" variant="gold" size="sm">
            <span>الامتحانات والشهادات</span>
            <ArrowLeft className="h-4 w-4" />
          </ButtonLink>
        </div>
      </div>
    </section>
  )
}
