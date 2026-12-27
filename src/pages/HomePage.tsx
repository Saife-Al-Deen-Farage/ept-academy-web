import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Copy,
  Check,
  Crown,
  Flame,
  KeyRound,
  Laptop,
  Maximize2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { AccreditationsSection } from '@/components/AccreditationsSection'
import { mergeAccreditations } from '@/components/accreditationsData'
import { Countdown } from '@/components/Countdown'
import { InstallAppButton } from '@/components/InstallAppButton'
import { AcademyStatsBar } from '@/components/infographics/AcademyStatsBar'
import { CertificationStepsInfographic } from '@/components/infographics/CertificationStepsInfographic'
import { StudentJourneyInfographic } from '@/components/infographics/StudentJourneyInfographic'
import { Pill } from '@/components/ui/Badge'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  InteractiveCard,
  Reveal,
  SectionHeading,
  StaggerContainer,
  StaggerItem,
} from '@/components/ui/Motion'
import { useAnnouncements, useHonors, usePartners } from '@/features/content/useContent'
import { useCourses } from '@/features/courses/useCourses'
import { discountPercent, useProducts } from '@/features/products/useProducts'
import { useFeaturedScholarship } from '@/features/scholarship/useScholarship'
import { useMemberCounterSettings, usePublicMemberCounts, useSiteSettings } from '@/features/settings/useSettings'
import { publicMediaUrl } from '@/lib/storage'
import { formatDateAr, formatEgp, isInternalUrl, safeUrl } from '@/lib/utils'

const campusPhotos = [
  {
    src: '/campus/tech-lab.jpg',
    tag: 'معمل التكنولوجيا',
    caption: 'معمل الكمبيوتر والبرمجة — مجهز بـ 6 محطات عمل حديثة وتكييف للتدريب العملي',
  },
  {
    src: '/campus/classroom.jpg',
    tag: 'قاعة التدريس',
    caption: 'قاعة المحاضرات الذكية — شاشة عرض كبيرة وسبورة ومقاعد مريحة',
  },
  {
    src: '/campus/labs-doors.jpg',
    tag: 'الأقسام',
    caption: 'معمل التكنولوجيا وقاعة اللغة الإنجليزية ومكتب الإدارة',
  },
  {
    src: '/campus/stairs-code.jpg',
    tag: 'مدخل الأكاديمية',
    caption: 'Learn Code, Build The Future — بيئة محفزة على الإبداع والبرمجة',
  },
  {
    src: '/campus/reception.jpg',
    tag: 'الاستقبال',
    caption: 'منطقة الاستقبال والاستعلامات ولوحة البرامج التدريبية',
  },
  {
    src: '/campus/waiting-area.jpg',
    tag: 'صالة الانتظار',
    caption: 'استراحة وانتظار مريحة للطلاب وأولياء الأمور',
  },
]

const STEM_PILLARS = [
  {
    letter: 'S',
    title: 'العلوم (Science)',
    desc: 'فهم المنهج العلمي، التجربة، اكتشاف الأخطاء (Debugging)، ومبادئ الكهرباء والحساسات في الروبوتات.',
    color: 'from-sky-500 to-navy-800',
  },
  {
    letter: 'T',
    title: 'التكنولوجيا (Technology)',
    desc: 'إتقان البرمجة (Scratch, Python, QUREO)، تصميم الويب، أدوات الذكاء الاصطناعي، والتصميم الإبداعي.',
    color: 'from-gold-400 to-gold-600',
  },
  {
    letter: 'E',
    title: 'الهندسة (Engineering)',
    desc: 'تصميم الخوارزميات وبناء المواقع والدوائر الإلكترونية ومشروعات Arduino خطوة بخطوة.',
    color: 'from-emerald-500 to-emerald-700',
  },
  {
    letter: 'M',
    title: 'الرياضيات (Mathematics)',
    desc: 'تنمية التفكير المنطقي، حل المشكلات، الإحداثيات، المعادلات، والنسب الهندسية في البرمجة والتصميم.',
    color: 'from-navy-600 to-navy-900',
  },
]

export function HomePage() {
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; caption: string } | null>(null)
  const [spotlightTab, setSpotlightTab] = useState<'special' | 'upper_vibe'>('special')
  const [courseDeptFilter, setCourseDeptFilter] = useState<string>('all')
  const [copiedCode, setCopiedCode] = useState(false)

  const { data: site } = useSiteSettings()
  const { data: counterSettings } = useMemberCounterSettings()
  const { data: liveCounts } = usePublicMemberCounts()
  const { data: courses = [], isLoading: loadingCourses } = useCourses(false)
  const { data: scholarship } = useFeaturedScholarship()
  const { data: offers = [] } = useAnnouncements({ placement: 'offer' })
  const { data: events = [] } = useAnnouncements({ placement: 'event' })
  const { data: honors = [] } = useHonors(false)
  const { data: partners = [] } = usePartners(false)
  const { data: products = [] } = useProducts(false)

  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 3)

  const mergedPartnersCount = useMemo(() => mergeAccreditations(partners).length, [partners])

  const shownMemberCount = useMemo(() => {
    if (!counterSettings?.enabled || !liveCounts) return null
    const realVal =
      counterSettings.scope === 'students'
        ? liveCounts.students_count
        : counterSettings.scope === 'instructors'
          ? liveCounts.instructors_count
          : liveCounts.total_count
    return counterSettings.mode === 'with_base' ? counterSettings.base_offset + realVal : realVal
  }, [counterSettings, liveCounts])

  const departmentTabs = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of courses) {
      const slug = c.departments?.slug
      const name = c.departments?.name_ar
      if (slug && name && !map.has(slug)) {
        map.set(slug, name)
      }
    }
    return [{ slug: 'all', name: 'الكل' }, ...Array.from(map.entries()).map(([slug, name]) => ({ slug, name }))]
  }, [courses])

  const filteredCourses = useMemo(() => {
    const base =
      courseDeptFilter === 'all'
        ? courses
        : courses.filter((c) => c.departments?.slug === courseDeptFilter)
    return base.slice(0, 6)
  }, [courses, courseDeptFilter])

  const specialUrlMatch = site?.special_event_url?.match(/\/courses\/([0-9a-f-]{36})/i)
  const specialCourse =
    (specialUrlMatch ? courses.find((c) => c.id === specialUrlMatch[1]) : undefined) ??
    courses.find((c) => c.id === '98e31344-753e-46bc-a902-b1b31d0aad31') ??
    courses.find((c) => c.require_invite_code) ??
    courses.find((c) => c.title_ar.includes('الإجازة') || c.discount_label_ar?.includes('4 أيام')) ??
    courses[0]
  const specialEventTitle =
    site?.special_event_title?.trim() || specialCourse?.title_ar || 'الحدث التدريبي الخاص'
  const specialEventHref =
    safeUrl(site?.special_event_url) || (specialCourse ? `/courses/${specialCourse.id}` : '/courses')
  const isSpecialEventExt = !isInternalUrl(specialEventHref)

  async function copyUpperVibeCode() {
    try {
      await navigator.clipboard?.writeText('UPPERVIBE')
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 2200)
    } catch {
      // ignore clipboard restrictions
    }
  }

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* 1. Cinematic Hero */}
      <Reveal>
        <section className="relative overflow-hidden rounded-3xl bg-navy-950 px-6 py-10 text-white shadow-lift sm:px-12 sm:py-14 lg:py-16">
          <img
            src="/campus/tech-lab.jpg"
            alt=""
            aria-hidden
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity"
          />
          <div className="pattern-grid-dark pointer-events-none absolute inset-0 opacity-40" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-navy-950 via-navy-900/90 to-navy-950/75" />
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="space-y-5">
              <Pill tone="gold" className="w-fit">
                <Sparkles className="h-3.5 w-3.5" />
                {site?.tagline || 'نُعلّم مهارات اليوم'}
              </Pill>

              <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl lg:text-5xl">
                {site?.academy_name || 'أكاديمية EPT'} —{' '}
                <span className="bg-gradient-to-l from-gold-300 via-gold-400 to-gold-200 bg-clip-text text-transparent">
                  الإنجليزية والتكنولوجيا
                </span>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-navy-100 sm:text-base">
                تعلّم اللغة الإنجليزية، أساسيات الحاسب، البرمجة، التصميم، والذكاء الاصطناعي في معامل مجهزة
                تجمع بين الشرح العملي والتطبيق المباشر وشهادات موثقة تؤهلك لسوق العمل.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <ButtonLink to="/courses" variant="gold" size="lg">
                  <span>تصفح الدورات</span>
                  <ArrowLeft className="h-4 w-4" />
                </ButtonLink>
                <ButtonLink to="/scholarship" variant="light" size="lg">
                  المنحة الشاملة
                </ButtonLink>
                <ButtonLink to="/certificates" variant="light" size="lg">
                  الشهادات المعتمدة
                </ButtonLink>
              </div>

              {counterSettings?.enabled && shownMemberCount !== null && (
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-gold-400/60 bg-gold-400/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-xs sm:text-sm">
                  <Users className="h-4 w-4 shrink-0 text-gold-300" />
                  <span>
                    انضم إلى{' '}
                    <strong className="text-sm text-gold-300 sm:text-base">
                      {shownMemberCount.toLocaleString('ar-EG')}
                    </strong>{' '}
                    {counterSettings.label_ar}
                  </span>
                </div>
              )}
            </div>

            {/* Official logo on crisp circular white plate for high contrast on dark navy */}
            <div className="flex flex-col items-center gap-3">
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <BrandLogo size="xl" priority />
              </motion.div>
              <p className="text-xs font-semibold tracking-wider text-gold-300" dir="ltr">
                {site?.tagline_en || 'Learn Today .. Build Tomorrow'}
              </p>
            </div>
          </div>

          {/* 3 Quick Pillars */}
          <div className="relative mt-9 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white/6 px-4 py-3 backdrop-blur-xs">
              <Laptop className="h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-xs font-bold text-white">معمل مجهز للتطبيق العملي</p>
                <p className="text-[11px] text-navy-200">تطبيق مباشر لكل طالب على جهازه</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/6 px-4 py-3 backdrop-blur-xs">
              <Users className="h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-xs font-bold text-white">مجموعات صغيرة ومحدودة</p>
                <p className="text-[11px] text-navy-200">متابعة فردية لكل طالب داخل القاعة</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/6 px-4 py-3 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-xs font-bold text-white">اعتمادات وشهادات موثقة</p>
                <p className="text-[11px] text-navy-200">تحقق فوري بكود QR لـ LinkedIn وسوق العمل</p>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* 2. Interactive Live Stats Bar */}
      <AcademyStatsBar
        memberCount={shownMemberCount}
        memberLabel={counterSettings?.label_ar || 'طالب وعضو مسجل بالأكاديمية'}
        coursesCount={courses.length}
        partnersCount={mergedPartnersCount}
      />

      {/* 3. Spotlight Hub — Bento Layout (Replaces stacked repeated dark banners) */}
      <section className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Primary Featured Card: Comprehensive Scholarship VIP */}
          {scholarship ? (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4 }}
              className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-gold-400/75 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-lift sm:p-8 lg:col-span-7"
            >
              <div className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full bg-gold-400/20 blur-3xl" />

              <div className="relative space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="gold">
                    <Crown className="h-3.5 w-3.5" />
                    برنامج VIP — عضوية ذهبية
                  </Pill>
                  <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                    من {scholarship.age_min} إلى {scholarship.age_max} سنة
                  </Pill>
                </div>

                <h2 className="text-xl font-extrabold text-white sm:text-3xl">{scholarship.title_ar}</h2>
                <p className="max-w-xl text-xs leading-relaxed text-navy-100 sm:text-sm">
                  {scholarship.summary_ar || scholarship.tagline_ar}
                </p>

                <div className="flex flex-wrap gap-3 pt-1 text-xs font-bold text-gold-300 sm:text-sm">
                  <span className="rounded-xl bg-white/8 px-3 py-1.5 ring-1 ring-white/15">
                    المصاريف: {formatEgp(scholarship.total_price_egp)}
                  </span>
                  <span className="rounded-xl bg-white/8 px-3 py-1.5 ring-1 ring-white/15">
                    التقسيط: {scholarship.installment_options.join(' أو ')} أقساط
                  </span>
                  {scholarship.total_hours > 0 && (
                    <span className="rounded-xl bg-white/8 px-3 py-1.5 ring-1 ring-white/15">
                      {scholarship.total_hours} ساعة تدريبية
                    </span>
                  )}
                </div>
              </div>

              <div className="relative mt-6 flex flex-wrap gap-3">
                <ButtonLink to="/scholarship" variant="gold" size="lg">
                  <span>تفاصيل المنحة والتقديم</span>
                  <ArrowLeft className="h-4 w-4" />
                </ButtonLink>
              </div>
            </motion.div>
          ) : null}

          {/* Secondary Interactive Tabbed Card: Special Event / New Valley x Upper Vibe */}
          <div
            className={`flex flex-col justify-between rounded-3xl border border-gold-300/70 bg-white p-5 shadow-soft sm:p-6 ${
              scholarship ? 'lg:col-span-5' : 'lg:col-span-12'
            }`}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5 rounded-2xl bg-navy-50 p-1">
                <button
                  type="button"
                  onClick={() => setSpotlightTab('special')}
                  className={`relative flex-1 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                    spotlightTab === 'special' ? 'text-navy-950' : 'text-navy-600 hover:text-navy-900'
                  }`}
                >
                  {spotlightTab === 'special' && (
                    <motion.span
                      layoutId="spotlight-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gold-400 shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5" />
                    الحدث الخاص
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSpotlightTab('upper_vibe')}
                  className={`relative flex-1 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                    spotlightTab === 'upper_vibe' ? 'text-navy-950' : 'text-navy-600 hover:text-navy-900'
                  }`}
                >
                  {spotlightTab === 'upper_vibe' && (
                    <motion.span
                      layoutId="spotlight-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gold-400 shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    الوادي × Upper Vibe
                  </span>
                </button>
              </div>

              <AnimatePresence mode="wait">
                {spotlightTab === 'special' ? (
                  <motion.div
                    key="special"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-3"
                  >
                    <Pill tone="gold">
                      <Flame className="h-3.5 w-3.5" />
                      الحدث الأساسي الحصري
                    </Pill>
                    <h3 className="text-lg font-extrabold leading-snug text-navy-950">
                      {specialEventTitle}
                    </h3>
                    <p className="text-xs leading-relaxed text-navy-600">
                      {site?.special_event_subtitle ||
                        'اشترك في الحدث الخاص فقط لتحصل على اشتراك ChatGPT لمدة شهر + تفعيل Canva Pro على إيميلك + سحب Cloud AI لـ 3 فائزين. (هذه المزايا حصرية للحدث الخاص فقط ولا تشملها أي امتحانات أخرى).'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {isSpecialEventExt ? (
                        <a
                          href={specialEventHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center justify-center rounded-xl bg-gold-400 px-4 text-xs font-bold text-navy-950 transition hover:bg-gold-300"
                        >
                          اشترك الآن في الحدث
                        </a>
                      ) : (
                        <ButtonLink to={specialEventHref} variant="gold" size="sm">
                          اشترك الآن في الحدث
                        </ButtonLink>
                      )}
                      {specialCourse?.require_invite_code && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-extrabold text-amber-900">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                          لكي يتم تفعيل الاشتراك يجب إدخال كود الدعوة (من ليدر الدفعة)
                        </span>
                      )}
                      <ButtonLink to="/certificates" variant="outline" size="sm">
                        شهادة الحدث الخاص
                      </ButtonLink>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="upper_vibe"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-3"
                  >
                    <Pill tone="gold">
                      <Sparkles className="h-3.5 w-3.5" />
                      إيفنت الوادي الجديد × Upper Vibe
                    </Pill>
                    <h3 className="text-lg font-extrabold leading-snug text-navy-950">
                      خصم 50% لطلاب الإيفنت + شهادة حضور مجانية بـ QR Code
                    </h3>
                    <p className="text-xs leading-relaxed text-navy-600">
                      احصل على خصم 50% على الورش الأونلاين + اشتراك Canva Pro لمدة سنة + امتحان شهادة الحضور المجانية.
                    </p>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-gold-300/80 bg-gold-50 px-3 py-2">
                      <div>
                        <span className="block text-[10px] font-semibold text-navy-600">كود الخصم:</span>
                        <span className="font-mono text-sm font-extrabold tracking-wider text-navy-950" dir="ltr">
                          UPPERVIBE
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={copyUpperVibeCode}
                        className="inline-flex items-center gap-1 rounded-lg bg-navy-950 px-3 py-1.5 text-[11px] font-bold text-gold-300 transition hover:bg-navy-800"
                      >
                        {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedCode ? 'تم النسخ' : 'نسخ الكود'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <ButtonLink to="/new-valley" variant="gold" size="sm">
                        صفحة الوادي الجديد
                      </ButtonLink>
                      <ButtonLink to="/upper-vibe" variant="outline" size="sm">
                        صفحة Upper Vibe
                      </ButtonLink>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Active Timed Offers (only rendered when available) */}
        {offers.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {offers.map((offer) => {
              const img = publicMediaUrl(offer.image_path)
              const cta = safeUrl(offer.cta_url)
              return (
                <Card key={offer.id} tone="gold" className="flex flex-col justify-between gap-4">
                  <div className="flex gap-4">
                    {img && (
                      <img
                        src={img}
                        alt={offer.title_ar}
                        loading="lazy"
                        decoding="async"
                        className="h-20 w-20 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-navy-950">{offer.title_ar}</h3>
                        {offer.show_countdown && offer.ends_at && <Countdown endsAt={offer.ends_at} />}
                      </div>
                      {offer.body_ar && <p className="text-sm text-navy-700">{offer.body_ar}</p>}
                      {offer.price_egp !== null && (
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-base font-bold text-navy-900">{formatEgp(offer.price_egp)}</span>
                          {offer.compare_at_price_egp && (
                            <span className="text-xs text-navy-400 line-through">
                              {formatEgp(offer.compare_at_price_egp)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  {cta && (
                    <div>
                      {isInternalUrl(cta) ? (
                        <ButtonLink to={cta} variant="primary" size="sm">
                          {offer.cta_label || 'استفد من العرض'}
                        </ButtonLink>
                      ) : (
                        <a
                          href={cta}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center rounded-lg bg-navy-700 px-3 text-sm font-semibold text-white hover:bg-navy-800"
                        >
                          {offer.cta_label || 'استفد من العرض'}
                        </a>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* 4. Dedicated Prominent Accreditations & Cooperation Protocols Section */}
      <Reveal>
        <AccreditationsSection />
      </Reveal>

      {/* 5. Courses Section — Clean Responsive Grid + Quick Department Filter */}
      <section className="space-y-6">
        <SectionHeading
          eyebrow="مسارات التدريب"
          icon={<Laptop className="h-3.5 w-3.5" />}
          title="الدورات التدريبية المتاحة"
          subtitle="اختر القسم المناسب لك وتصفح أبرز الدورات العملية المحدثة."
          action={
            <ButtonLink to="/courses" variant="outline" size="sm">
              <span>عرض كل الدورات ({courses.length})</span>
              <ArrowLeft className="h-4 w-4" />
            </ButtonLink>
          }
        />

        {departmentTabs.length > 2 && (
          <div className="flex flex-wrap gap-2">
            {departmentTabs.map((dept) => {
              const active = courseDeptFilter === dept.slug
              return (
                <button
                  key={dept.slug}
                  type="button"
                  onClick={() => setCourseDeptFilter(dept.slug)}
                  className={`relative rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    active ? 'text-navy-950' : 'border border-navy-100 bg-white text-navy-700 hover:bg-navy-50'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="home-course-dept"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gold-400 shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{dept.name}</span>
                </button>
              )
            })}
          </div>
        )}

        {loadingCourses ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl border border-navy-100 bg-white/80" />
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <EmptyState title="لا توجد دورات منشورة حالياً" />
        ) : (
          <motion.div layout className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const cover = publicMediaUrl(course.cover_path)
              const hasDiscount = Boolean(
                (course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp) ||
                  course.discount_label_ar
              )
              const pct =
                course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp
                  ? Math.round(((course.compare_at_price_egp - course.price_egp) / course.compare_at_price_egp) * 100)
                  : 0

              return (
                <motion.div
                  key={course.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.25 }}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-navy-100/90 bg-white shadow-soft transition-all hover:border-gold-400/80 hover:shadow-lift"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-navy-950/5">
                      {cover ? (
                        <img
                          src={cover}
                          alt={course.title_ar}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-navy-300">
                          <Laptop className="h-10 w-10" />
                        </div>
                      )}
                      {hasDiscount && (
                        <span className="absolute top-3 right-3 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                          {course.discount_label_ar || `خصم ${pct}%`}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 p-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {course.departments?.name_ar && <Pill tone="neutral">{course.departments.name_ar}</Pill>}
                        {course.duration_text && (
                          <span className="text-[11px] font-medium text-navy-500">{course.duration_text}</span>
                        )}
                      </div>
                      <h3 className="line-clamp-2 text-base font-extrabold text-navy-950">{course.title_ar}</h3>
                      <p className="line-clamp-2 text-xs leading-relaxed text-navy-600">{course.description_ar}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-navy-100/80 px-5 py-3.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-base font-extrabold text-navy-900">{formatEgp(course.price_egp)}</span>
                      {course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp && (
                        <span className="text-xs text-navy-400 line-through">
                          {formatEgp(course.compare_at_price_egp)}
                        </span>
                      )}
                    </div>
                    <ButtonLink to={`/courses/${course.id}`} variant="gold" size="sm">
                      التفاصيل
                    </ButtonLink>
                  </div>
                </motion.div>
              )
            })}
          </motion.div>
        )}
      </section>

      {/* 6. Interactive Student Journey Infographic */}
      <Reveal>
        <StudentJourneyInfographic />
      </Reveal>

      {/* 7. STEM Methodology Section */}
      <section className="space-y-6 rounded-3xl border border-navy-100 bg-white p-6 shadow-soft sm:p-8 lg:p-10">
        <SectionHeading
          eyebrow="منهجية STEM العالمية"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          title="كيف نُعلّم التكنولوجيا في EPT وفق معايير STEM؟"
          subtitle="نجمع بين العلوم والتكنولوجيا والهندسة والرياضيات في مشاريع عملية داخل المعمل وأونلاين لتنمية التفكير المنطقي والإبداع."
          action={
            <ButtonLink to="/courses" variant="primary" size="sm">
              تصفح برامج التكنولوجيا
            </ButtonLink>
          }
        />

        <StaggerContainer className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" staggerDelay={0.07}>
          {STEM_PILLARS.map((item) => (
            <StaggerItem key={item.letter}>
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="flex h-full flex-col gap-3 rounded-2xl border border-navy-100 bg-navy-50/40 p-5 transition hover:border-gold-400 hover:shadow-soft"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.color} text-lg font-extrabold text-white shadow-sm`}
                  >
                    {item.letter}
                  </span>
                  <h3 className="text-sm font-extrabold text-navy-950">{item.title}</h3>
                </div>
                <p className="text-xs leading-relaxed text-navy-600">{item.desc}</p>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </section>

      {/* 8. Interactive Certification & QR Steps Infographic */}
      <Reveal>
        <CertificationStepsInfographic />
      </Reveal>

      {/* 9. Featured Digital Products */}
      {featuredProducts.length > 0 && (
        <section className="space-y-5">
          <SectionHeading
            title="منتجات واشتراكات رقمية"
            subtitle="اشتراكات أصلية وأدوات تساعدك في الدراسة والعمل والتصميم."
            action={
              <Link to="/products" className="inline-flex items-center gap-1 text-sm font-bold text-navy-700 hover:text-gold-600">
                <span>عرض الكل</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product) => {
              const pct = discountPercent(product.price_egp, product.compare_at_price_egp)
              return (
                <InteractiveCard key={product.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold text-navy-950">{product.title_ar}</h3>
                      {pct && <Pill tone="gold">خصم {pct}%</Pill>}
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-navy-600 sm:text-sm">
                      {product.description_ar}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-navy-100/80 pt-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-navy-900">{formatEgp(product.price_egp)}</span>
                      {product.compare_at_price_egp && (
                        <span className="text-xs text-navy-400 line-through">
                          {formatEgp(product.compare_at_price_egp)}
                        </span>
                      )}
                    </div>
                    <ButtonLink to={`/products?buy=${product.id}`} variant="gold" size="sm">
                      اشترِ الآن
                    </ButtonLink>
                  </div>
                </InteractiveCard>
              )
            })}
          </div>
        </section>
      )}

      {/* Honors Wall */}
      {honors.length > 0 && (
        <section className="space-y-5">
          <SectionHeading
            icon={<Award className="h-5 w-5 text-gold-600" />}
            title="لوحة الشرف والتكريم"
            subtitle="نحتفي بطلابنا ومدربينا المتميزين داخل الأكاديمية."
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {honors.map((h) => (
              <InteractiveCard key={h.id} className="flex items-center gap-4 border-gold-200/80">
                {h.photo_url ? (
                  <img
                    src={h.photo_url}
                    alt={h.display_name}
                    loading="lazy"
                    decoding="async"
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-gold-300"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gold-100 text-lg font-bold text-gold-800">
                    {h.display_name.slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <Pill tone={h.person_kind === 'student' ? 'gold' : 'navy'}>
                    {h.person_kind === 'student' ? 'طالب متميز' : 'مدرب متميز'}
                  </Pill>
                  <h3 className="truncate font-bold text-navy-950">{h.display_name}</h3>
                  {h.title_ar && <p className="text-xs font-medium text-navy-700">{h.title_ar}</p>}
                  {h.description_ar && <p className="line-clamp-2 text-xs text-navy-500">{h.description_ar}</p>}
                </div>
              </InteractiveCard>
            ))}
          </div>
        </section>
      )}

      {/* Events */}
      {events.length > 0 && (
        <section className="space-y-5">
          <SectionHeading icon={<Calendar className="h-5 w-5 text-gold-600" />} title="الفعاليات والأحداث" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => {
              const img = publicMediaUrl(ev.image_path)
              return (
                <Card key={ev.id} className="space-y-3">
                  {img && (
                    <img
                      src={img}
                      alt={ev.title_ar}
                      loading="lazy"
                      decoding="async"
                      className="max-h-56 w-full rounded-xl bg-navy-950/5 object-contain"
                    />
                  )}
                  <h3 className="text-base font-bold text-navy-950">{ev.title_ar}</h3>
                  {ev.body_ar && <p className="text-sm text-navy-600">{ev.body_ar}</p>}
                  {ev.starts_at && <p className="text-xs text-navy-400">{formatDateAr(ev.starts_at)}</p>}
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {/* 10. Explore Campus Gallery (Clean Responsive Grid + Lightbox) */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow="مقر الأكاديمية"
          icon={<Building2 className="h-3.5 w-3.5" />}
          title="استكشف معامل وقاعات أكاديمية EPT"
          subtitle="جولة بالصور داخل مقر الأكاديمية في جهينة — اضغط على أي صورة للتكبير."
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {campusPhotos.map((photo, idx) => (
            <motion.button
              key={photo.src}
              type="button"
              onClick={() => setLightboxSrc(photo)}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.3, delay: idx * 0.04 }}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-navy-100 bg-white text-right shadow-soft transition hover:-translate-y-1 hover:border-gold-400 hover:shadow-lift"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-navy-950">
                <img
                  src={photo.src}
                  alt={photo.caption}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute top-3 right-3 rounded-full bg-gold-400 px-2.5 py-0.5 text-[11px] font-bold text-navy-950 shadow-sm">
                  {photo.tag}
                </span>
                <span className="absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-xl bg-navy-950/75 text-white opacity-90 backdrop-blur-xs transition group-hover:bg-gold-400 group-hover:text-navy-950">
                  <Maximize2 className="h-4 w-4" />
                </span>
              </div>
              <div className="p-4">
                <p className="line-clamp-2 text-xs font-bold leading-relaxed text-navy-900 sm:text-sm">
                  {photo.caption}
                </p>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* 11. Mobile App Download Strip */}
      <Reveal>
        <section className="relative overflow-hidden rounded-3xl border border-gold-300/60 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-lift sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400/20 text-gold-300 ring-1 ring-gold-400/40">
                <Smartphone className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-white sm:text-xl">حمّل تطبيق أكاديمية EPT على موبايلك</h2>
                <p className="text-xs text-navy-200 sm:text-sm">
                  متاح للتحميل الفوري لجميع الزوار والطلاب على Android و iPhone والكمبيوتر لمتابعة جدولك وامتحاناتك
                  وشهاداتك بضغطة واحدة.
                </p>
              </div>
            </div>
            <InstallAppButton variant="gold" size="md" label="تحميل التطبيق الآن" className="shrink-0" />
          </div>
        </section>
      </Reveal>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxSrc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/88 p-4 backdrop-blur-xs"
            onClick={() => setLightboxSrc(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative max-w-4xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                aria-label="إغلاق"
                className="absolute -top-11 left-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-gold-400 hover:text-navy-950"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={lightboxSrc.src}
                alt={lightboxSrc.caption}
                className="max-h-[78vh] rounded-2xl object-contain shadow-2xl"
              />
              <p className="text-center text-sm font-semibold text-white">{lightboxSrc.caption}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
