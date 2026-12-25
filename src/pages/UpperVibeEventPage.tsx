import { useState } from 'react'
import { Award, Check, CheckCircle2, Clock, Copy, Gift, Globe2, Laptop, MessageCircle, ShoppingBag, Sparkles } from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { InteractiveCard, Reveal } from '@/components/ui/Motion'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'

const WORKSHOPS = [
  {
    key: 'canva',
    title: 'ورشة التصميم على Canva والجرافيك ديزاين',
    matchKeyword: 'ورشة التصميم على canva',
    sessions: '3 سيشنز أونلاين (ساعتان – ساعتان ونصف للسيشن)',
    summary: 'تصميم البوسترات والسوشيال ميديا والهويات البصرية باحترافية من الصفر حتى مستوى العمل الحر.',
    highlights: ['تطبيق عملي مباشر في كل سيشن', 'امتحان تقييمي في نهاية الورشة', 'شهادة معتمدة بـ QR و ID على LinkedIn'],
  },
  {
    key: 'ai',
    title: 'ورشة استخدام أدوات الذكاء الاصطناعي',
    matchKeyword: 'ورشة استخدام أدوات الذكاء الاصطناعي',
    sessions: '3 سيشنز أونلاين (ساعتان – ساعتان ونصف للسيشن)',
    summary: 'توظيف أدوات الذكاء الاصطناعي مثل ChatGPT وأدوات الإنتاج الحديثة في الدراسة والعمل وصناعة المحتوى.',
    highlights: ['كتابة الأوامر الاحترافية (Prompting)', 'امتحان تقييمي في نهاية الورشة', 'شهادة معتمدة بـ QR و ID على LinkedIn'],
  },
  {
    key: 'business',
    title: 'ورشة البيزنس والمنتجات الرقمية',
    matchKeyword: 'ورشة البيزنس والمنتجات الرقمية',
    sessions: '3 سيشنز أونلاين (ساعتان – ساعتان ونصف للسيشن)',
    summary: 'كيف تبني منتجاً رقمياً وتسوّقه وتبدأ دخلاً أونلاين باستخدام أدوات التكنولوجيا والعمل الحر.',
    highlights: ['خطة إطلاق عملية للمنتجات الرقمية', 'امتحان تقييمي في نهاية الورشة', 'شهادة معتمدة بـ QR و ID على LinkedIn'],
  },
]

export function UpperVibeEventPage() {
  const { user } = useAuth()
  const { data: courses = [] } = useCourses(false)
  const [copied, setCopied] = useState(false)

  async function handleCopyCode() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText('UPPERVIBE')
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2500)
      }
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <Reveal>
        <section className="relative overflow-hidden rounded-3xl bg-navy-950 px-6 py-10 text-white shadow-lift sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
          <div className="relative space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="gold">
                <Sparkles className="h-3.5 w-3.5" />
                أهلاً بطلبة إيفنت Upper Vibe
              </Pill>
              <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                EPT Technology — قسم التكنولوجيا
              </Pill>
            </div>

            <h1 className="text-2xl font-bold leading-snug sm:text-4xl">
              باقة إيفنت Upper Vibe —{' '}
              <span className="bg-gradient-to-l from-gold-300 via-gold-400 to-gold-200 bg-clip-text text-transparent">
                خصم 50% + Canva Pro مجاناً
              </span>
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-navy-100 sm:text-base">
              ورش عملية أونلاين بالكامل (3 سيشنز لكل ورشة)، اختبارات إلكترونية فورية، شهادات معتمدة برمز QR و ID
              تُضاف مباشرة على LinkedIn ومنصات العمل الحر، بالإضافة إلى اشتراكات المنتجات الرقمية.
            </p>

            {/* Promo Code Box */}
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold-400/40 bg-white/5 p-4 backdrop-blur-xs">
              <Gift className="h-6 w-6 shrink-0 text-gold-400" />
              <div className="flex-1 min-w-[200px]">
                <p className="text-xs text-navy-200">كود الخصم الحصري لطلبة الإيفنت (50%):</p>
                <p className="text-lg font-extrabold tracking-wider text-gold-300" dir="ltr">
                  UPPERVIBE
                </p>
              </div>
              <Button type="button" variant="gold" size="sm" onClick={handleCopyCode}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'تم نسخ الكود!' : 'نسخ كود الخصم'}
              </Button>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              {!user && (
                <ButtonLink to="/signup" variant="gold" size="lg">
                  إنشاء حساب مجاني الآن
                </ButtonLink>
              )}
              <ButtonLink to="/certificates" variant="light" size="lg">
                الامتحانات والشهادات الدولية
              </ButtonLink>
              <ButtonLink to="/products" variant="light" size="lg">
                المنتجات الرقمية (ChatGPT / Canva)
              </ButtonLink>
            </div>
          </div>
        </section>
      </Reveal>

      {/* Pricing Summary */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3 border-navy-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-950">خيار الحضور فقط</h2>
            <Pill tone="neutral">3 سيشنز أونلاين</Pill>
          </div>
          <p className="text-2xl font-extrabold text-navy-900">180 ج.م</p>
          <p className="text-xs text-navy-600">
            حضور الـ 3 سيشنز التدريبية أونلاين كاملة (6 إلى 7.5 ساعات تدريبية) بدون شهادة.
          </p>
        </Card>

        <Card tone="gold" className="space-y-3 border-gold-400">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-950">الباقة الكاملة + الشهادة + Canva Pro</h2>
            <Pill tone="gold">الأكثر طلباً</Pill>
          </div>
          <p className="text-2xl font-extrabold text-navy-950">250 ج.م إجمالي</p>
          <ul className="space-y-1 text-xs font-medium text-navy-800">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              حضور الـ 3 سيشنز أونلاين + الامتحان النهائي
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              شهادة معتمدة بـ QR Code و ID وتُضاف مباشرة إلى LinkedIn ومنصات العمل الحر
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              هدية اشتراك Canva Pro لمدة سنة مجاناً مع أي ورشة
            </li>
          </ul>
        </Card>
      </section>

      {/* 3 Workshops */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Laptop className="h-5 w-5 text-gold-600" />
          <h2 className="text-xl font-bold text-navy-900">الورش الأونلاين المتاحة</h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {WORKSHOPS.map((w) => {
            const matchedCourse = courses.find((c) =>
              `${c.title_ar} ${c.title_en ?? ''}`.toLowerCase().includes(w.matchKeyword.toLowerCase()),
            )
            const discountedAmt = matchedCourse ? Math.round(matchedCourse.price_egp * 0.5) : 180
            const targetUrl = matchedCourse
              ? user
                ? `/student/pay?courseId=${matchedCourse.id}&amount=${discountedAmt}&promo=UPPERVIBE`
                : `/courses/${matchedCourse.id}`
              : '/courses?dept=technology'

            return (
              <InteractiveCard key={w.key} className="flex flex-col justify-between gap-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-xs">
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-gold-700">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{w.sessions}</span>
                  </div>
                  <h3 className="text-base font-bold text-navy-950">{w.title}</h3>
                  <p className="text-xs leading-relaxed text-navy-600">{w.summary}</p>
                  <ul className="space-y-1.5 pt-1 text-xs text-navy-700">
                    {w.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2 border-t border-navy-50 pt-3">
                  <ButtonLink to={targetUrl} variant="primary" size="sm" className="w-full justify-center">
                    اشترك الآن بكود UPPERVIBE
                  </ButtonLink>
                </div>
              </InteractiveCard>
            )
          })}
        </div>
      </section>

      {/* Quick Actions: Exams, Digital Products, WhatsApp */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <Award className="h-6 w-6 text-gold-600" />
            <h3 className="font-bold text-navy-950">الامتحانات والشهادات الدولية</h3>
            <p className="text-xs text-navy-600">
              استعرض الاختبارات المتاحة ومسارات شهادات Google و Amazon، واحصل على شهادة EPT بـ QR Code.
            </p>
          </div>
          <ButtonLink to="/certificates" variant="outline" size="sm">
            دخول بوابة الشهادات
          </ButtonLink>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <ShoppingBag className="h-6 w-6 text-gold-600" />
            <h3 className="font-bold text-navy-950">المنتجات والاشتراكات الرقمية</h3>
            <p className="text-xs text-navy-600">
              اشتراكات ChatGPT و Canva Pro وأدوات الذكاء الاصطناعي — شراء مباشر بالإيميل وتفعيل سريع.
            </p>
          </div>
          <ButtonLink to="/products" variant="outline" size="sm">
            تصفح المنتجات الرقمية
          </ButtonLink>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <Globe2 className="h-6 w-6 text-gold-600" />
            <h3 className="font-bold text-navy-950">تحتاج مساعدة أو حجز سريع؟</h3>
            <p className="text-xs text-navy-600">
              تواصل معنا مباشرة عبر واتساب لتأكيد اشتراكك في أي ورشة أو منتج رقمي بخصم الإيفنت.
            </p>
          </div>
          <a
            href="https://wa.me/201003164911"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            واتساب: 01003164911
          </a>
        </Card>
      </section>
    </div>
  )
}
