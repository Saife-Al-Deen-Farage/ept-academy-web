import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Laptop,
  Route,
  Trophy,
} from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { SectionHeading } from '@/components/ui/Motion'

const JOURNEY_STEPS = [
  {
    step: 1,
    short: 'تحديد المسار',
    title: 'اختيار التخصص والمسار المناسب لك',
    icon: Compass,
    description:
      'نبدأ معك بتحديد مستواك وأهدافك لاختيار الأنسب بين مسارات اللغة الإنجليزية، البرمجة، الذكاء الاصطناعي، التصميم، أو المنحة الشاملة.',
    outcomes: ['استشارة مجانية لتحديد المستوى', 'خطة تعلم واضحة تناسب عمرك', 'مجموعات صغيرة لمتابعة دقيقة'],
    ctaLabel: 'استكشف الدورات',
    ctaTo: '/courses',
  },
  {
    step: 2,
    short: 'التدريب العملي',
    title: 'تعلّم بالتطبيق المباشر داخل المعمل أو أونلاين',
    icon: Laptop,
    description:
      'تحضر محاضرات تفاعلية مبنية على منهجية STEM العالمية، مع جهاز مخصص لك داخل المعمل أو غرف بث مباشر منظمة مع مدربين متخصصين.',
    outcomes: ['تطبيق عملي في كل محاضرة', 'إشراف هندسي ولغوي مباشر', 'متابعة الجدول والحضور من حسابك'],
    ctaLabel: 'غرف المحاضرات',
    ctaTo: '/rooms',
  },
  {
    step: 3,
    short: 'المشاريع والدوري',
    title: 'بناء مشاريع حقيقية والمنافسة في دوري النقاط',
    icon: Trophy,
    description:
      'تحوّل ما تعلمته إلى مشاريع عملية ومعرض أعمال حقيقي، وتجمع نقاط التميز لتتصدر دوري الأكاديمية وتفوز بمكافآت وخصومات.',
    outcomes: ['مشاريع فعلية لبورتفوليو قوي', 'نقاط ومنافسة في لوحة الشرف', 'تحفيز مستمر حتى الإتقان'],
    ctaLabel: 'شاهد دوري النقاط',
    ctaTo: '/leaderboard',
  },
  {
    step: 4,
    short: 'الاختبار التقييمي',
    title: 'اجتياز الامتحان الإلكتروني الفوري',
    icon: ClipboardCheck,
    description:
      'تختبر مهاراتك عبر نظام امتحانات إلكتروني ذكي بوقت محدد ونتيجة فورية تؤهلك لإصدار الشهادة المعتمدة دون أي تعقيد.',
    outcomes: ['نتيجة فورية بعد التسليم', 'أسئلة قياس فهم وتطبيق', 'امتحانات دولية ومحلية متكاملة'],
    ctaLabel: 'بوابة الامتحانات',
    ctaTo: '/certificates',
  },
  {
    step: 5,
    short: 'الشهادة وسوق العمل',
    title: 'توثيق الشهادة والانطلاق نحو العمل الحر والتوظيف',
    icon: Award,
    description:
      'تحصل على شهادة موثقة برمز QR وكود تحقق فريد جاهزة للإضافة على LinkedIn والتقديم على منصات فري لانسر وكفيل وخمسات ووظفني.',
    outcomes: ['رابط تحقق فوري بكود QR', 'جاهزة لـ LinkedIn والسيرة الذاتية', 'انطلاقة حقيقية للعمل الحر'],
    ctaLabel: 'الشهادات والتحقق',
    ctaTo: '/certificates',
  },
]

export function StudentJourneyInfographic() {
  const [activeIndex, setActiveIndex] = useState(0)
  const current = JOURNEY_STEPS[activeIndex]
  const CurrentIcon = current.icon
  const progressPct = (activeIndex / (JOURNEY_STEPS.length - 1)) * 100

  return (
    <section className="space-y-6 rounded-3xl border border-navy-100 bg-white p-6 shadow-soft sm:p-8 lg:p-10">
      <SectionHeading
        eyebrow="إنفوجرافيك تفاعلي"
        icon={<Route className="h-3.5 w-3.5" />}
        title="رحلة الطالب داخل أكاديمية EPT"
        subtitle="اضغط على أي محطة لتتعرف كيف ننقلك خطوة بخطوة من البداية حتى الشهادة المعتمدة والجاهزية لسوق العمل."
      />

      {/* Interactive Stepper Bar */}
      <div className="relative pt-2">
        {/* Background track line (Desktop) */}
        <div className="pointer-events-none absolute right-[10%] left-[10%] top-[2.15rem] hidden h-1.5 rounded-full bg-navy-100 lg:block">
          <motion.div
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 220, damping: 28 }}
            className="h-full rounded-full bg-gradient-to-l from-navy-800 via-gold-500 to-gold-400"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none lg:grid lg:grid-cols-5 lg:gap-3 lg:overflow-visible lg:pb-0">
          {JOURNEY_STEPS.map((item, idx) => {
            const Icon = item.icon
            const isActive = idx === activeIndex
            const isCompleted = idx < activeIndex
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`group relative flex shrink-0 flex-col items-center gap-2 rounded-2xl p-2.5 text-center transition lg:shrink ${
                  isActive ? 'text-navy-950' : 'text-navy-500 hover:text-navy-900'
                }`}
              >
                <div className="relative flex h-12 w-12 items-center justify-center">
                  {isActive && (
                    <motion.span
                      layoutId="journey-active-ring"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute -inset-1.5 rounded-2xl border-2 border-gold-400 bg-gold-400/15"
                    />
                  )}
                  <span
                    className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl font-bold transition-colors ${
                      isActive
                        ? 'bg-navy-950 text-gold-400 shadow-md'
                        : isCompleted
                          ? 'bg-gold-400 text-navy-950'
                          : 'bg-navy-50 text-navy-600 ring-1 ring-navy-100 group-hover:bg-navy-100'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="space-y-0.5">
                  <span className="block text-[10px] font-bold text-gold-600">الخطوة {item.step}</span>
                  <span className="block whitespace-nowrap text-xs font-extrabold">{item.short}</span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Interactive Detail Panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-2xl border border-gold-300/60 bg-navy-950 p-6 text-white shadow-lift sm:p-8"
        >
          <div className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full bg-gold-400/15 blur-3xl" />

          <div className="relative grid items-center gap-6 lg:grid-cols-[1.35fr_0.65fr]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400 px-3 py-1 text-xs font-extrabold text-navy-950">
                  <CurrentIcon className="h-3.5 w-3.5" />
                  المحطة {current.step} من {JOURNEY_STEPS.length}
                </span>
                <span className="text-xs font-semibold text-navy-200">{current.short}</span>
              </div>

              <h3 className="text-lg font-extrabold text-white sm:text-2xl">{current.title}</h3>
              <p className="max-w-2xl text-xs leading-relaxed text-navy-100 sm:text-sm">{current.description}</p>

              <div className="flex flex-wrap gap-2 pt-1">
                {current.outcomes.map((outcome) => (
                  <span
                    key={outcome}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-gold-200 ring-1 ring-white/15"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-gold-400" />
                    {outcome}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-start gap-3 lg:items-end">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="surface-dark-only rounded-xl px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20 disabled:opacity-35"
                >
                  السابقة
                </button>
                <button
                  type="button"
                  disabled={activeIndex === JOURNEY_STEPS.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(JOURNEY_STEPS.length - 1, i + 1))}
                  className="rounded-xl bg-gold-400/20 px-3.5 py-2 text-xs font-bold text-gold-300 ring-1 ring-gold-400/40 transition hover:bg-gold-400/30 disabled:opacity-35"
                >
                  التالية
                </button>
              </div>

              <ButtonLink to={current.ctaTo} variant="gold" size="md">
                <span>{current.ctaLabel}</span>
                <ArrowLeft className="h-4 w-4" />
              </ButtonLink>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  )
}
