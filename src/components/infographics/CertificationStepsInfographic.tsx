import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  QrCode,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { SectionHeading } from '@/components/ui/Motion'

const CERT_STEPS = [
  {
    num: 1,
    icon: ClipboardCheck,
    title: 'إتمام التدريب أو اجتياز الامتحان',
    desc: 'أكمل دورتك العملية أو اجتز الاختبار الإلكتروني التقييمي بنجاح من حسابك على المنصة.',
    highlight: 'دعم امتحانات Microsoft Learn & Google Skillshop',
  },
  {
    num: 2,
    icon: Sparkles,
    title: 'إصدار فوري باسمك الكامل',
    desc: 'تصدر الشهادة بتصميم رسمي أنيق يحمل اسمك الموثق، اسم البرنامج، وتاريخ الاجتياز.',
    highlight: 'جاهزة للتحميل والطباعة بدقة عالية',
  },
  {
    num: 3,
    icon: QrCode,
    title: 'توثيق رقمي بـ QR Code و ID فريد',
    desc: 'كل شهادة ترتبط بكود تحقق فريد وصفحة عامة على الموقع لإثبات صحتها أمام أي جهة.',
    highlight: 'رابط تحقق فوري مدى الحياة',
  },
  {
    num: 4,
    icon: Share2,
    title: 'إضافة مباشرة إلى ملفك المهني',
    desc: 'أضف شهادتك إلى LinkedIn واستخدمها لتعزيز فرصك على فري لانسر، كفيل، خمسات، ووظفني.',
    highlight: 'تعزيز الموثوقية أمام العملاء وأصحاب العمل',
  },
]

const CAREER_CHIPS = ['LinkedIn', 'فري لانسر', 'كفيل', 'خمسات', 'وظفني']

export function CertificationStepsInfographic() {
  const [activeStep, setActiveStep] = useState(0)

  return (
    <section className="rounded-3xl border border-navy-100 bg-white p-6 shadow-soft sm:p-8 lg:p-10">
      <div className="grid items-center gap-8 lg:grid-cols-[1.12fr_0.88fr]">
        {/* Right Column (RTL Start): Interactive Steps */}
        <div className="space-y-6">
          <SectionHeading
            eyebrow="نظام التوثيق الرقمي"
            icon={<Award className="h-3.5 w-3.5" />}
            title="كيف تحصل على شهادتك المعتمدة في 4 خطوات؟"
            subtitle="مسار واضح وسريع من اجتياز الاختبار وحتى توثيق الشهادة ومشاركتها في سوق العمل."
          />

          <div className="relative space-y-3">
            {/* Vertical connector line */}
            <div className="pointer-events-none absolute right-[1.45rem] top-5 bottom-5 w-0.5 bg-navy-100" />

            {CERT_STEPS.map((step, idx) => {
              const Icon = step.icon
              const isActive = idx === activeStep
              return (
                <motion.button
                  key={step.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  onMouseEnter={() => setActiveStep(idx)}
                  whileHover={{ x: -3 }}
                  transition={{ duration: 0.18 }}
                  className={`relative flex w-full items-start gap-3.5 rounded-2xl border p-4 text-right transition-all ${
                    isActive
                      ? 'border-gold-400 bg-gold-50/70 shadow-soft'
                      : 'border-navy-100 bg-white hover:border-gold-300/70'
                  }`}
                >
                  <span
                    className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold transition-colors ${
                      isActive ? 'bg-navy-950 text-gold-400 shadow-sm' : 'bg-navy-50 text-navy-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-extrabold text-gold-700">0{step.num}</span>
                      <h3 className="text-sm font-extrabold text-navy-950 sm:text-base">{step.title}</h3>
                    </div>
                    <p className="text-xs leading-relaxed text-navy-600">{step.desc}</p>
                    <p className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-bold text-navy-800">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {step.highlight}
                    </p>
                  </div>
                </motion.button>
              )
            })}
          </div>

          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/certificates" variant="gold" size="md">
              <span>تصفح الامتحانات والشهادات</span>
              <ArrowLeft className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>

        {/* Left Column (RTL End): Animated Verified Certificate Preview */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          <div className="relative overflow-hidden rounded-3xl border-2 border-gold-400 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-lift sm:p-7">
            <div className="pointer-events-none absolute -top-16 -left-16 h-48 w-48 rounded-full bg-gold-400/20 blur-3xl" />
            <div className="pointer-events-none absolute inset-3 rounded-2xl border border-gold-400/25" />

            <div className="relative space-y-5">
              {/* Top Verified Badge */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  شهادة موثقة وقابلة للتحقق الفوري
                </span>
                <span className="font-mono text-[10px] font-bold tracking-wider text-gold-300" dir="ltr">
                  ID: EPT-2026-VERIFIED
                </span>
              </div>

              {/* Certificate Body Mockup */}
              <div className="space-y-2 py-2 text-center">
                <img
                  src="/brand/ept-academy-logo.png"
                  alt="EPT Academy"
                  loading="lazy"
                  decoding="async"
                  className="mx-auto h-12 w-auto object-contain"
                />
                <p className="text-[11px] font-semibold tracking-wider text-gold-300" dir="ltr">
                  CERTIFICATE OF ACHIEVEMENT
                </p>
                <p className="text-lg font-extrabold text-white sm:text-xl">شهادة إتمام وتفوق معتمدة</p>
                <div className="mx-auto h-0.5 w-24 rounded-full bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
                <p className="text-xs text-navy-200">تُمنح هذه الشهادة للطالب بعد اجتياز المسار والاختبار بنجاح</p>
              </div>

              {/* Bottom QR + Verification Seal */}
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/12">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-gold-300">تحقق فوري عبر QR Code</p>
                  <p className="text-[11px] text-navy-200">
                    امسح الكود لتأكيد بيانات الطالب، الدرجة، وتاريخ الإصدار من موقع الأكاديمية.
                  </p>
                </div>
                <motion.div
                  animate={{ scale: activeStep === 2 ? 1.08 : 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  className="surface-logo-plate flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-md"
                >
                  <QrCode className="h-12 w-12 text-navy-950" />
                </motion.div>
              </div>

              {/* Career Platforms Chips */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <p className="text-[11px] font-bold text-navy-200">جاهزة للإضافة والتوثيق على:</p>
                <div className="flex flex-wrap gap-1.5">
                  {CAREER_CHIPS.map((platform) => (
                    <motion.span
                      key={platform}
                      whileHover={{ scale: 1.06 }}
                      className="rounded-lg bg-gold-400/15 px-2.5 py-1 text-[11px] font-bold text-gold-200 ring-1 ring-gold-400/35"
                    >
                      {platform}
                    </motion.span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
