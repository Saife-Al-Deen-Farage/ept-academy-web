import { useState } from 'react'
import { Award, Check, CheckCircle2, Copy, Gift, GraduationCap, Lock, MessageCircle, ShoppingBag, Sparkles } from 'lucide-react'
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
    summary: 'تصميم البوسترات والسوشيال ميديا والهويات البصرية باحترافية من الصفر حتى مستوى العمل الحر.',
  },
  {
    key: 'ai',
    title: 'ورشة استخدام أدوات الذكاء الاصطناعي',
    matchKeyword: 'ورشة استخدام أدوات الذكاء الاصطناعي',
    summary: 'توظيف أدوات الذكاء الاصطناعي مثل ChatGPT في الدراسة والعمل وصناعة المحتوى.',
  },
  {
    key: 'business',
    title: 'ورشة البيزنس والمنتجات الرقمية',
    matchKeyword: 'ورشة البيزنس والمنتجات الرقمية',
    summary: 'كيف تبني منتجاً رقمياً وتسوّقه وتبدأ دخلاً أونلاين باستخدام أدوات التكنولوجيا والعمل الحر.',
  },
]

export function NewValleyEventPage() {
  const { user } = useAuth()
  const { data: courses = [] } = useCourses(false)
  const [copied, setCopied] = useState(false)

  function handleCopyCode() {
    navigator.clipboard?.writeText('UPPERVIBE').catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2500)
  }

  return (
    <div className="space-y-10">
      {/* Hero */}
      <Reveal>
        <section className="relative overflow-hidden rounded-3xl bg-navy-950 px-6 py-10 text-white shadow-lift sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
          <div className="relative space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="gold">
                <Sparkles className="h-3.5 w-3.5" />
                إيفنت الوادي الجديد × Upper Vibe
              </Pill>
              <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                أكاديمية EPT — الإنجليزية والتكنولوجيا
              </Pill>
            </div>

            <h1 className="text-2xl font-bold leading-snug sm:text-4xl">
              خصومات طلاب الوادي الجديد و Upper Vibe —{' '}
              <span className="bg-gradient-to-l from-gold-300 via-gold-400 to-gold-200 bg-clip-text text-transparent">
                خصم 50% + شهادة حضور مجانية
              </span>
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-navy-100 sm:text-base">
              أهلاً بجميع طلاب ومشاركي إيفنت الوادي الجديد و Upper Vibe! استخرج شهادة الحضور المعتمدة مجاناً، واحصل
              على خصم 50% على الورش الأونلاين + اشتراك Canva Pro لمدة سنة + باقات ChatGPT Plus.
            </p>

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold-400/40 bg-white/5 p-4">
              <Gift className="h-6 w-6 shrink-0 text-gold-400" />
              <div className="flex-1 min-w-[200px]">
                <p className="text-xs text-navy-200">كود الخصم الخاص بطلاب الإيفنت (50%):</p>
                <p className="text-lg font-extrabold tracking-wider text-gold-300" dir="ltr">
                  UPPERVIBE
                </p>
              </div>
              <Button type="button" variant="gold" size="sm" onClick={handleCopyCode}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'تم نسخ الكود!' : 'نسخ كود الخصم'}
              </Button>
            </div>

            {!user && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-950/50 p-4">
                <Lock className="h-5 w-5 shrink-0 text-emerald-300" />
                <p className="flex-1 text-xs text-emerald-100 sm:text-sm">
                  للاستفادة من الشهادة المجانية أو خصومات الإيفنت، أنشئ حسابك أو سجّل دخولك بالإيميل أولاً:
                </p>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink to="/signup" variant="gold" size="sm">
                    إنشاء حساب جديد
                  </ButtonLink>
                  <ButtonLink to="/signin" variant="outline" size="sm" className="border-white/30 text-white hover:bg-white/10">
                    تسجيل الدخول
                  </ButtonLink>
                </div>
              </div>
            )}
          </div>
        </section>
      </Reveal>

      {/* Free Event Certificate Card */}
      <Card tone="gold" className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-navy-950 font-bold text-lg">
            <Award className="h-6 w-6 text-gold-600" />
            <span>امتحان شهادة الحضور المجانية لإيفنت الوادي الجديد</span>
          </div>
          <p className="text-xs leading-relaxed text-navy-700 sm:text-sm">
            أجب عن التقييم السريع واحصل على شهادة حضور معتمدة من <strong>Upper Vibe × EPT Academy</strong> برقم
            تحقق <strong>ID</strong> ورمز <strong>QR Code</strong> مع إمكانية إضافتها مباشرة على{' '}
            <strong>LinkedIn</strong>.
          </p>
        </div>
        {user ? (
          <ButtonLink to="/certificates" variant="primary" size="md">
            <GraduationCap className="h-4 w-4" />
            دخول امتحان الشهادة المجانية
          </ButtonLink>
        ) : (
          <ButtonLink to="/signup" variant="primary" size="md">
            <Lock className="h-4 w-4" />
            سجّل بالإيميل لدخول امتحان الشهادة
          </ButtonLink>
        )}
      </Card>

      {/* Workshops with 50% Discount */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-navy-950">الورش الأونلاين بخصم 50% لطلاب الإيفنت</h2>
          <p className="text-xs text-navy-600">
            180 ج.م لحضور الورشة (بدلاً من 360 ج.م) + 70 ج.م رسوم الشهادة المعتمدة + اشتراك Canva Pro لمدة سنة.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {WORKSHOPS.map((w) => {
            const matched = courses.find((c) => c.title_ar.toLowerCase().includes(w.matchKeyword))
            const targetHref = user
              ? matched
                ? `/courses/${matched.id}`
                : '/courses'
              : '/signup'
            return (
              <InteractiveCard key={w.key} className="flex flex-col justify-between gap-4 border-navy-100">
                <div className="space-y-2">
                  <Pill tone="gold">خصم 50% بكود UPPERVIBE</Pill>
                  <h3 className="text-base font-bold text-navy-950">{w.title}</h3>
                  <p className="text-xs leading-relaxed text-navy-600">{w.summary}</p>
                  <ul className="space-y-1 pt-1 text-xs text-navy-700">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />3 سيشنز أونلاين تطبيق عملي
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      شهادة معتمدة + Canva Pro لمدة سنة
                    </li>
                  </ul>
                </div>
                <ButtonLink to={targetHref} variant={user ? 'gold' : 'primary'} size="sm" className="w-full justify-center">
                  {user ? 'اشترك الآن بخصم 50%' : 'سجّل بالإيميل للاشتراك'}
                </ButtonLink>
              </InteractiveCard>
            )
          })}
        </div>
      </section>

      {/* Digital Products & WhatsApp */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <ShoppingBag className="h-6 w-6 text-gold-600" />
            <h3 className="font-bold text-navy-950">الاشتراكات والمنتجات الرقمية</h3>
            <p className="text-xs text-navy-600">
              احصل على <strong>Canva Pro</strong> (50 ج.م) وباقات <strong>ChatGPT Plus</strong> (تبدأ من 150 ج.م)
              بتفعيل سريع بعد مراجعة الإيصال.
            </p>
          </div>
          <ButtonLink to={user ? '/products' : '/signup'} variant="outline" size="sm">
            {user ? 'تصفح المنتجات الرقمية' : 'سجّل بالإيميل لتصفح المنتجات'}
          </ButtonLink>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <MessageCircle className="h-6 w-6 text-emerald-600" />
            <h3 className="font-bold text-navy-950">استفسار أو حجز سريع عبر واتساب</h3>
            <p className="text-xs text-navy-600">
              تواصل معنا مباشرة للاستفسار عن عروض إيفنت الوادي الجديد و Upper Vibe.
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
