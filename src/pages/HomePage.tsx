import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Award, Building2, Calendar, ChevronLeft, ChevronRight, Crown, Flame, Handshake, Laptop, Maximize2, ShieldCheck, Smartphone, Sparkles, Users, X } from 'lucide-react'
import { Countdown } from '@/components/Countdown'
import { InstallAppButton } from '@/components/InstallAppButton'
import { Pill } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PartnersStrip } from '@/components/PartnersStrip'
import { EmptyState } from '@/components/ui/EmptyState'
import { InteractiveCard, Reveal } from '@/components/ui/Motion'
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

export function HomePage() {
  const [activeSlide, setActiveSlide] = useState(0)
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; caption: string } | null>(null)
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

  return (
    <div className="space-y-12">
      {/* Cinematic Hero */}
      <Reveal>
        <section className="relative overflow-hidden rounded-3xl bg-navy-950 px-6 py-12 text-white shadow-lift sm:px-12 sm:py-16">
          <img
            src="/campus/tech-lab.jpg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-navy-950 via-navy-900/90 to-navy-950/75" />
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="space-y-4">
              <Pill tone="gold" className="w-fit">
                <Sparkles className="h-3.5 w-3.5" />
                {site?.tagline || 'نُعلّم مهارات اليوم'}
              </Pill>
              <h1 className="text-2xl font-bold leading-snug sm:text-4xl lg:text-5xl">
                {site?.academy_name || 'أكاديمية EPT'} —{' '}
                <span className="bg-gradient-to-l from-gold-300 via-gold-400 to-gold-200 bg-clip-text text-transparent">
                  الإنجليزية والتكنولوجيا
                </span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-navy-100 sm:text-base">
                تعلّم اللغة الإنجليزية، أساسيات الحاسب، البرمجة، التصميم، والذكاء الاصطناعي في معامل مجهزة
                تجمع بين الشرح العملي والتطبيق المباشر.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <ButtonLink to="/courses" variant="gold" size="lg">
                  تصفح الدورات
                </ButtonLink>
                <ButtonLink to="/scholarship" variant="light" size="lg">
                  المنحة الشاملة
                </ButtonLink>
                <ButtonLink to="/products" variant="light" size="lg">
                  المنتجات الرقمية
                </ButtonLink>
              </div>
              {counterSettings?.enabled && liveCounts && (() => {
                const realVal =
                  counterSettings.scope === 'students'
                    ? liveCounts.students_count
                    : counterSettings.scope === 'instructors'
                      ? liveCounts.instructors_count
                      : liveCounts.total_count
                const shownCount =
                  counterSettings.mode === 'with_base'
                    ? counterSettings.base_offset + realVal
                    : realVal
                return (
                  <div className="inline-flex items-center gap-2.5 rounded-2xl border-2 border-gold-400 bg-gold-400/20 px-4 py-2.5 text-sm font-bold text-white shadow-sm backdrop-blur-xs">
                    <Users className="h-5 w-5 text-gold-300" />
                    <span>
                      انضم إلى <strong className="text-gold-300 text-base">{shownCount.toLocaleString('ar-EG')}</strong>{' '}
                      {counterSettings.label_ar}
                    </span>
                  </div>
                )
              })()}
            </div>

            <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-center gap-3">
                <img
                  src="/brand/ept-academy-logo.jpg"
                  alt="EPT Academy"
                  className="h-20 w-20 rounded-2xl object-cover ring-1 ring-white/20 sm:h-24 sm:w-24"
                />
                <img
                  src="/brand/ept-technology-logo.jpg"
                  alt="EPT Technology"
                  className="h-20 w-20 rounded-2xl object-cover ring-1 ring-gold-400/40 sm:h-24 sm:w-24"
                />
              </div>
              <p className="text-xs font-medium tracking-wide text-gold-300" dir="ltr">
                {site?.tagline_en || 'Learn Today .. Build Tomorrow'}
              </p>
            </div>
          </div>

          <div className="relative mt-8 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 backdrop-blur-xs">
              <Laptop className="h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-xs font-bold text-white">معمل مجهز للتطبيق العملي</p>
                <p className="text-[11px] text-navy-200">تطبيق مباشر لكل طالب على جهازه</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 backdrop-blur-xs">
              <Users className="h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-xs font-bold text-white">مجموعات صغيرة ومحدودة</p>
                <p className="text-[11px] text-navy-200">متابعة فردية لكل طالب داخل القاعة</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-xs font-bold text-white">إشراف هندسي ولغوي متخصص</p>
                <p className="text-[11px] text-navy-200">مناهج حديثة تواكب سوق العمل</p>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* New Valley x Upper Vibe Event Banner */}
      <Reveal>
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-gold-400 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 p-6 text-white shadow-lift">
          <div className="space-y-1.5 max-w-2xl">
            <Pill tone="gold">
              <Sparkles className="h-3.5 w-3.5" />
              إعلان هام — إيفنت الوادي الجديد × Upper Vibe
            </Pill>
            <h2 className="text-lg font-bold sm:text-xl">
              خصم 50% لطلاب الوادي الجديد و Upper Vibe + امتحان شهادة الحضور المجانية
            </h2>
            <p className="text-xs text-navy-100 sm:text-sm">
              استخدم كود الخصم <strong className="text-gold-300" dir="ltr">UPPERVIBE</strong> للحصول على خصم 50% على
              الورش الأونلاين + اشتراك Canva Pro لمدة سنة + شهادة حضور مجانية معتمدة بـ QR Code.
            </p>
          </div>
          <ButtonLink to="/new-valley" variant="gold" size="md">
            عرض تفاصيل الإيفنت والخصومات
          </ButtonLink>
        </section>
      </Reveal>

      {/* Featured Comprehensive Scholarship - VIP Gold/Navy */}
      {scholarship && (
        <Reveal delay={0.05}>
        <section className="relative overflow-hidden rounded-3xl border border-gold-400/50 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-lift sm:p-8">
          <div className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full bg-gold-400/15 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="gold">
                  <Crown className="h-3.5 w-3.5" />
                  برنامج VIP — عضوية ذهبية
                </Pill>
                <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                  من {scholarship.age_min} إلى {scholarship.age_max} سنة
                </Pill>
              </div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">{scholarship.title_ar}</h2>
              <p className="max-w-2xl text-sm leading-relaxed text-navy-100 sm:text-base">
                {scholarship.summary_ar || scholarship.tagline_ar}
              </p>
              <div className="flex flex-wrap gap-4 pt-1 text-sm font-semibold text-gold-300">
                <span>المصاريف: {formatEgp(scholarship.total_price_egp)}</span>
                <span>• التقسيط: {scholarship.installment_options.join(' أو ')} أقساط</span>
                {scholarship.total_hours > 0 && <span>• {scholarship.total_hours} ساعة تدريبية</span>}
              </div>
            </div>
            <div className="shrink-0">
              <ButtonLink to="/scholarship" variant="gold" size="lg">
                تفاصيل المنحة والتقديم
              </ButtonLink>
            </div>
          </div>
        </section>
        </Reveal>
      )}

      {/* Offers with countdown */}
      {offers.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-gold-600" />
            <h2 className="text-xl font-bold text-navy-900">العروض والخصومات الحالية</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {offers.map((offer) => {
              const img = publicMediaUrl(offer.image_path)
              const cta = safeUrl(offer.cta_url)
              return (
                <Card key={offer.id} tone="gold" className="flex flex-col justify-between gap-4">
                  <div className="flex gap-4">
                    {img && (
                      <img src={img} alt={offer.title_ar} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="space-y-1.5 flex-1">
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
        </section>
      )}

      {/* Honors wall */}
      {honors.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-gold-600" />
            <h2 className="text-xl font-bold text-navy-900">لوحة الشرف والتكريم</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {honors.map((h) => (
              <Card key={h.id} className="flex items-center gap-4 border-gold-200">
                {h.photo_url ? (
                  <img src={h.photo_url} alt={h.display_name} className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-gold-300" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gold-100 text-lg font-bold text-gold-800">
                    {h.display_name.slice(0, 1)}
                  </div>
                )}
                <div className="space-y-1 min-w-0">
                  <Pill tone={h.person_kind === 'student' ? 'gold' : 'navy'}>
                    {h.person_kind === 'student' ? 'طالب متميز' : 'مدرب متميز'}
                  </Pill>
                  <h3 className="font-bold text-navy-950 truncate">{h.display_name}</h3>
                  {h.title_ar && <p className="text-xs font-medium text-navy-700">{h.title_ar}</p>}
                  {h.description_ar && <p className="text-xs text-navy-500 line-clamp-2">{h.description_ar}</p>}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Courses grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy-900">الدورات المتاحة</h2>
          <Link to="/courses" className="text-sm font-semibold text-navy-700 hover:underline">
            عرض كل الدورات
          </Link>
        </div>

        {loadingCourses ? (
          <p className="text-sm text-navy-500">جاري تحميل الدورات...</p>
        ) : courses.length === 0 ? (
          <EmptyState title="لا توجد دورات منشورة حالياً" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.slice(0, 6).map((course) => {
              const cover = publicMediaUrl(course.cover_path)
              return (
                <InteractiveCard key={course.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    {cover && (
                      <img src={cover} alt={course.title_ar} className="max-h-56 w-full rounded-xl bg-navy-950/5 object-contain" />
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      <Pill tone="neutral">{course.departments?.name_ar}</Pill>
                      {(course.discount_label_ar ||
                        (course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp)) && (
                        <Pill tone="rejected">
                          {course.discount_label_ar ||
                            `خصم ${Math.round(((course.compare_at_price_egp! - course.price_egp) / course.compare_at_price_egp!) * 100)}%`}
                        </Pill>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-navy-950">{course.title_ar}</h3>
                    <p className="line-clamp-2 text-sm text-navy-600">{course.description_ar}</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-navy-50 pt-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-navy-900">{formatEgp(course.price_egp)}</p>
                        {course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp && (
                          <span className="text-xs text-navy-400 line-through">
                            {formatEgp(course.compare_at_price_egp)}
                          </span>
                        )}
                      </div>
                      {course.duration_text && <p className="text-xs text-navy-400">{course.duration_text}</p>}
                    </div>
                    <ButtonLink to={`/courses/${course.id}`} variant="outline" size="sm">
                      التفاصيل
                    </ButtonLink>
                  </div>
                </InteractiveCard>
              )
            })}
          </div>
        )}
      </section>

      {/* Featured digital products */}
      {featuredProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-navy-900">منتجات واشتراكات رقمية</h2>
            <Link to="/products" className="text-sm font-semibold text-navy-700 hover:underline">
              عرض الكل
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product) => {
              const pct = discountPercent(product.price_egp, product.compare_at_price_egp)
              return (
                <InteractiveCard key={product.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-navy-950">{product.title_ar}</h3>
                      {pct && <Pill tone="gold">خصم {pct}%</Pill>}
                    </div>
                    <p className="line-clamp-2 text-sm text-navy-600">{product.description_ar}</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-navy-50 pt-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-navy-900">{formatEgp(product.price_egp)}</span>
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

      {/* Events */}
      {events.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-navy-700" />
            <h2 className="text-xl font-bold text-navy-900">الفعاليات والأحداث</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => {
              const img = publicMediaUrl(ev.image_path)
              return (
                <Card key={ev.id} className="space-y-3">
                  {img && <img src={img} alt={ev.title_ar} className="max-h-56 w-full rounded-xl bg-navy-950/5 object-contain" />}
                  <h3 className="text-base font-bold text-navy-950">{ev.title_ar}</h3>
                  {ev.body_ar && <p className="text-sm text-navy-600">{ev.body_ar}</p>}
                  {ev.starts_at && <p className="text-xs text-navy-400">{formatDateAr(ev.starts_at)}</p>}
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {/* Partners & Accreditations */}
      {partners.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Handshake className="h-5 w-5 text-navy-700" />
            <h2 className="text-xl font-bold text-navy-900">شركاء التعاون والاعتمادات</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {partners.map((p) => {
              const logo = publicMediaUrl(p.logo_path)
              const url = safeUrl(p.website_url)
              return (
                <Card key={p.id} className="flex flex-col items-center gap-2.5 text-center">
                  {logo && <img src={logo} alt={p.name_ar} className="h-16 w-16 rounded-xl object-contain" />}
                  <Pill tone={p.kind === 'accreditation' ? 'gold' : 'neutral'}>
                    {p.kind === 'accreditation' ? 'اعتماد' : 'بروتوكول تعاون'}
                  </Pill>
                  <h3 className="text-sm font-bold text-navy-900">{p.name_ar}</h3>
                  {p.description_ar && <p className="text-xs text-navy-500">{p.description_ar}</p>}
                  {url && (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-navy-700 hover:underline">
                      زيارة الموقع
                    </a>
                  )}
                </Card>
              )
            })}
          </div>
        </section>
      )}
      {/* STEM Methodology Section for Students & Parents */}
      <Reveal>
        <section className="space-y-5 rounded-3xl border border-navy-100 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <Pill tone="gold">
                <Sparkles className="h-3.5 w-3.5" />
                منهجية STEM العالمية
              </Pill>
              <h2 className="text-xl font-bold text-navy-950 sm:text-2xl">
                كيف نُعلّم التكنولوجيا في EPT Technology وفق معايير STEM؟
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-navy-600 sm:text-sm">
                لا نكتفي بالحفظ النظري؛ بل نطبّق مع الطالب نظام <strong>STEM</strong> العالمي الذي يجمع بين العلوم
                والتكنولوجيا والهندسة والرياضيات في مشاريع عملية داخل المعمل وأونلاين.
              </p>
            </div>
            <ButtonLink to="/courses" variant="primary" size="sm">
              تصفح برامج التكنولوجيا
            </ButtonLink>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                letter: 'S',
                title: 'العلوم (Science)',
                desc: 'فهم المنهج العلمي، التجربة، اكتشاف الأخطاء (Debugging)، ومبادئ الكهرباء والحساسات في الروبوتات.',
              },
              {
                letter: 'T',
                title: 'التكنولوجيا (Technology)',
                desc: 'إتقان البرمجة (Scratch, Python, QUREO)، تصميم الويب، أدوات الذكاء الاصطناعي، والتصميم الإبداعي.',
              },
              {
                letter: 'E',
                title: 'الهندسة (Engineering)',
                desc: 'تصميم الخوارزميات وبناء المواقع والدوائر الإلكترونية ومشروعات Arduino خطوة بخطوة.',
              },
              {
                letter: 'M',
                title: 'الرياضيات (Mathematics)',
                desc: 'تنمية التفكير المنطقي، حل المشكلات، الإحداثيات، المعادلات، والنسب الهندسية في البرمجة والتصميم.',
              },
            ].map((item) => (
              <div
                key={item.letter}
                className="space-y-2 rounded-2xl border border-navy-100 bg-navy-50/40 p-4 transition hover:border-gold-400"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-950 text-base font-extrabold text-gold-400">
                    {item.letter}
                  </span>
                  <h3 className="text-sm font-bold text-navy-950">{item.title}</h3>
                </div>
                <p className="text-xs leading-relaxed text-navy-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      {/* Explore Campus - Cinematic Showcase */}
      <Reveal>
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-navy-700" />
              <h2 className="text-xl font-bold text-navy-900 sm:text-2xl">استكشف المكان</h2>
            </div>
            <p className="text-xs text-navy-500 sm:text-sm">جولة داخل معامل وقاعات أكاديمية EPT في جهينة</p>
          </div>

          <div className="overflow-hidden rounded-3xl bg-navy-950 p-3 shadow-lift sm:p-4">
            <div className="relative aspect-[16/9] max-h-[460px] w-full overflow-hidden rounded-2xl bg-navy-900">
              <AnimatePresence mode="wait">
                <motion.img
                  key={campusPhotos[activeSlide].src}
                  src={campusPhotos[activeSlide].src}
                  alt={campusPhotos[activeSlide].caption}
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="h-full w-full object-cover"
                />
              </AnimatePresence>

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/20 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-6">
                <div className="space-y-1">
                  <Pill tone="gold">{campusPhotos[activeSlide].tag}</Pill>
                  <p className="text-sm font-bold text-white sm:text-lg">
                    {campusPhotos[activeSlide].caption}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="تكبير الصورة"
                    onClick={() => setLightboxSrc(campusPhotos[activeSlide])}
                    className="rounded-xl bg-white/15 p-2 text-white backdrop-blur-xs hover:bg-white/25"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="الصورة السابقة"
                    onClick={() =>
                      setActiveSlide((i) => (i - 1 + campusPhotos.length) % campusPhotos.length)
                    }
                    className="rounded-xl bg-white/15 p-2 text-white backdrop-blur-xs hover:bg-white/25"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="الصورة التالية"
                    onClick={() => setActiveSlide((i) => (i + 1) % campusPhotos.length)}
                    className="rounded-xl bg-gold-400 p-2 text-navy-950 hover:bg-gold-300"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
              {campusPhotos.map((photo, idx) => {
                const active = idx === activeSlide
                return (
                  <button
                    key={photo.src}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`group relative overflow-hidden rounded-xl border-2 text-right transition-all ${
                      active
                        ? 'border-gold-400 ring-2 ring-gold-400/30'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img src={photo.src} alt={photo.tag} className="aspect-video w-full object-cover" />
                    <span className="block truncate bg-navy-900/90 px-2 py-1 text-[11px] font-semibold text-white">
                      {photo.tag}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      </Reveal>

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
                  متاح للتحميل الفوري لجميع الزوار والطلاب على Android و iPhone والكمبيوتر لمتابعة جدولك وامتحاناتك وشهاداتك بضغطة واحدة.
                </p>
              </div>
            </div>
            <InstallAppButton variant="gold" size="md" label="تحميل التطبيق الآن" className="shrink-0" />
          </div>
        </section>
      </Reveal>

      <Reveal>
        <PartnersStrip />
      </Reveal>

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxSrc(null)}
        >
          <div className="relative max-w-4xl space-y-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              aria-label="إغلاق"
              className="absolute -top-10 left-0 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <img src={lightboxSrc.src} alt={lightboxSrc.caption} className="max-h-[80vh] rounded-2xl object-contain" />
            <p className="text-center text-sm font-medium text-white">{lightboxSrc.caption}</p>
          </div>
        </div>
      )}
    </div>
  )
}
