import { useState, type FormEvent } from 'react'
import {
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  Laptop,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { formatEgp } from '@/lib/utils'

const BENEFITS = [
  {
    title: 'عقلية تحليلية قوية',
    desc: 'الطفل يتعلم يفكك المشكلة الكبيرة لخطوات صغيرة ويفكر بمنطق منظم في الدراسة والحياة.',
  },
  {
    title: 'تحويل وقت الشاشة لإنتاج',
    desc: 'بدلاً من استهلاك الألعاب فقط، ابنك يصمم ألعابه ومواقعه ومشاريعه الذكية بنفسه.',
  },
  {
    title: 'مهارة المستقبل المطلوبة',
    desc: 'تأسيس حقيقي في البرمجة والذكاء الاصطناعي يؤهله مبكراً لسوق العمل والتفوق التقني.',
  },
  {
    title: 'يبدأ من الصفر تماماً',
    desc: 'لا يحتاج أي خبرة سابقة؛ نبدأ معه خطوة بخطوة من الأساسيات حتى تنفيذ مشاريع كاملة.',
  },
]

const PERSONALITY_IMPACTS = [
  {
    num: 1,
    title: 'التفكير المنطقي والتحليلي',
    desc: 'يتعلم ربط السبب بالنتيجة وتحليل المواقف بهدوء بدلاً من التسرع.',
  },
  {
    num: 2,
    title: 'الانضباط والترتيب الذهني',
    desc: 'كتابة الكود تعوّد الطفل على الدقة، ترتيب الأولويات، والتركيز على التفاصيل.',
  },
  {
    num: 3,
    title: 'حل المشكلات بدون إحباط',
    desc: 'اكتشاف الأخطاء البرمجية وتصحيحها يزرع فيه الصبر والمثابرة والتجربة.',
  },
  {
    num: 4,
    title: 'ثقة حقيقية بالنفس',
    desc: 'عندما يرى لعبته أو موقعه يعمل أمامه في الساعة الثانية للتطبيق، يشعر بإنجاز ملموس.',
  },
  {
    num: 5,
    title: 'بداية مبكرة لمهارة ذات عائد',
    desc: 'يمتلك بورتفوليو مشاريع وشهادة معتمدة بكود QR توثق مستواه منذ الصغر.',
  },
]

const DIPLOMA_TRACKS = [
  'أساسيات الحاسب و ICDL وبناء المهارات الرقمية',
  'البرمجة التأسيسية بـ Scratch ثم الانتقال إلى Python',
  'تصميم وتطوير مواقع الويب (HTML / CSS / JavaScript)',
  'مبادئ Arduino والروبوتات وإنترنت الأشياء',
  'التصميم الإبداعي واستخدام أدوات الذكاء الاصطناعي بأمان',
  'مهارات العرض والتقديم وحل المشكلات + شهادة معتمدة بـ QR',
]

const PLANS = [
  {
    id: 'monthly-single',
    badge: 'اشتراك مرن',
    title: 'الاشتراك الشهري — طفل واحد',
    price: 350,
    compareAt: 500,
    period: 'شهرياً',
    highlight: 'محاضرتان أسبوعياً × ساعتان (ساعة شرح + ساعة تطبيق)',
    features: [
      'متابعة فردية لمستوى الطالب في كل محاضرة',
      'ساعة شرح عملي + ساعة تطبيق وبناء مشاريع',
      'تقييم دوري وتقارير تقدم لولي الأمر',
    ],
  },
  {
    id: 'monthly-duo',
    badge: 'عرض الصديقين — وفر 200 ج.م',
    title: '2 صحاب مع بعض على نفس الجهاز',
    price: 500,
    compareAt: 700,
    period: 'شهرياً للاثنين معاً',
    highlight: '250 ج.م فقط لكل طالب — يتشاركان نفس الجهاز والتطبيق',
    featured: true,
    features: [
      'يشترك اثنان من الأصدقاء أو الإخوة على جهاز واحد',
      'محاضرتان أسبوعياً × ساعتان (ساعة شرح + ساعة تطبيق)',
      'تعاون عملي في المشاريع وشهادة مستقلة لكل طالب',
    ],
  },
  {
    id: 'annual',
    badge: 'أفضل قيمة — المنحة الشاملة',
    title: 'الاشتراك السنوي الشامل',
    price: 700,
    compareAt: 1400,
    period: 'سنوياً',
    highlight: 'تغطية مسار الدبلومة الشاملة للأطفال طوال العام',
    features: [
      'كل مسارات البرمجة، الويب، الذكاء الاصطناعي، والروبوتات',
      'محاضرتان أسبوعياً × ساعتان (ساعة شرح + ساعة تطبيق)',
      'شهادة الدبلومة الشاملة المعتمدة بكود QR ورابط LinkedIn',
    ],
  },
]

export function KidsCodingLandingPage() {
  const [parentName, setParentName] = useState('')
  const [phone, setPhone] = useState('')
  const [childAge, setChildAge] = useState('')
  const [hasDevice, setHasDevice] = useState<'نعم متاح' | 'لا غير متاح'>('نعم متاح')
  const [selectedPlan, setSelectedPlan] = useState(PLANS[1].title)
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const text = [
      'مرحباً أكاديمية EPT، أرغب في حجز اشتراك دبلومة البرمجة والذكاء الاصطناعي للأطفال:',
      `• اسم ولي الأمر: ${parentName.trim()}`,
      `• رقم التليفون: ${phone.trim()}`,
      `• عمر الطفل: ${childAge.trim()} سنة`,
      `• هل متاح جهاز (كمبيوتر/لاب توب/تابلت): ${hasDevice}`,
      `• الباقة المختارة: ${selectedPlan}`,
    ].join('\n')
    setSubmitted(true)
    window.open(`https://wa.me/201003164911?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-10 pb-8">
      {/* Hero Section */}
      <section className="rounded-3xl bg-navy-950 p-6 text-white shadow-xl sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="gold">
                <Sparkles className="h-3.5 w-3.5" />
                دبلومة الأطفال والناشئين (6 – 17 سنة)
              </Pill>
              <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                تبع المنحة الشاملة — EPT Academy
              </Pill>
            </div>
            <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl">
              البرمجة مش مجرد كتابة كود…
              <span className="mt-1 block text-gold-400">دي طريقة تفكير بتبني عقلية ناجحة لطفلك</span>
            </h1>
            <p className="text-sm leading-relaxed text-navy-100 sm:text-base">
              علّم ابنك البرمجة، الذكاء الاصطناعي، وتصميم الويب والألعاب من الصفر، ضمن نظام تدريبي عملي
              بمعدل <strong className="text-white">محاضرتين أسبوعياً (ساعتان للمحاضرة: ساعة شرح + ساعة تطبيق)</strong>.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#plans"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 py-3 text-sm font-bold text-navy-950 transition hover:bg-gold-400"
              >
                استعرض باقات الاشتراك (تبدأ من 350 ج.م)
              </a>
              <ButtonLink to="/products" variant="outline" className="border-white/25 text-white hover:bg-white/10">
                اشترك وادفع أونلاين الآن
              </ButtonLink>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gold-400/30 bg-navy-900/60 p-2">
            <img
              src="/course-covers/kids-coding.jpg"
              alt="دبلومة البرمجة والذكاء الاصطناعي للأطفال"
              className="w-full rounded-xl object-contain"
            />
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <div key={b.title} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-bold text-gold-300">{b.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-navy-100">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Lecture Schedule Banner */}
      <Card tone="gold" className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-6 w-6 shrink-0 text-navy-900" />
          <div>
            <p className="text-sm font-extrabold text-navy-950">محاضرتان في الأسبوع</p>
            <p className="text-xs text-navy-800">انتظام أسبوعي يبني مهارة الطفل بدون ضغط على الدراسة.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Laptop className="mt-0.5 h-6 w-6 shrink-0 text-navy-900" />
          <div>
            <p className="text-sm font-extrabold text-navy-950">وقت المحاضرة: ساعتان كاملتان</p>
            <p className="text-xs text-navy-800">النصف الأول (الساعة الأولى): شرح مبسط وتفاعلي للمفاهيم.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Cpu className="mt-0.5 h-6 w-6 shrink-0 text-navy-900" />
          <div>
            <p className="text-sm font-extrabold text-navy-950">النصف الثاني: ساعة تطبيق عملي</p>
            <p className="text-xs text-navy-800">الساعة الثانية كاملة لتنفيذ الأكواد والمشاريع بيد الطالب.</p>
          </div>
        </div>
      </Card>

      {/* Why coding shapes personality */}
      <section className="space-y-4">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-navy-950">ليه البرمجة بتفرق في شخصية الطفل؟</h2>
          <p className="mt-1 text-sm text-navy-600">5 مهارات حياتية يكتسبها ابنك أثناء تعلّم البرمجة والذكاء الاصطناعي</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PERSONALITY_IMPACTS.map((item) => (
            <Card key={item.num} className="space-y-2 border-navy-100">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-sm font-extrabold text-gold-400">
                {item.num}
              </span>
              <h3 className="text-sm font-bold text-navy-950">{item.title}</h3>
              <p className="text-xs leading-relaxed text-navy-600">{item.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Curriculum inside Comprehensive Scholarship */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-navy-950">ماذا يدرس الطفل ضمن الدبلومة الشاملة؟</h2>
            <p className="text-xs text-navy-500">رحلة متكاملة من التأسيس الرقمي حتى بناء المشاريع والذكاء الاصطناعي</p>
          </div>
          <ButtonLink to="/scholarship" variant="outline" size="sm">
            تفاصيل المنحة الشاملة كاملة
          </ButtonLink>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DIPLOMA_TRACKS.map((track) => (
            <div key={track} className="flex items-start gap-2.5 rounded-xl bg-navy-50/70 p-3.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p className="text-sm font-semibold text-navy-900">{track}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Pricing Plans */}
      <section id="plans" className="space-y-5">
        <div className="text-center">
          <Pill tone="gold">نظام العروض والباقات المرنة</Pill>
          <h2 className="mt-2 text-2xl font-extrabold text-navy-950">اختر باقة الاشتراك المناسبة لطفلك</h2>
          <p className="mt-1 text-sm text-navy-600">
            جميع الباقات تشمل محاضرتين أسبوعياً (ساعتان: ساعة شرح + ساعة تطبيق عملي)
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <Card
              key={plan.id}
              className={`flex flex-col justify-between gap-5 ${
                plan.featured ? 'border-2 border-gold-500 ring-2 ring-gold-200' : 'border-navy-100'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Pill tone={plan.featured ? 'gold' : 'neutral'}>{plan.badge}</Pill>
                  {plan.id === 'monthly-duo' && <Users className="h-5 w-5 text-gold-600" />}
                  {plan.id === 'annual' && <Award className="h-5 w-5 text-navy-700" />}
                </div>
                <h3 className="text-lg font-extrabold text-navy-950">{plan.title}</h3>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl font-black text-navy-950">{formatEgp(plan.price)}</span>
                  <span className="text-xs font-semibold text-navy-500">/ {plan.period}</span>
                  <span className="text-xs text-navy-400 line-through">{formatEgp(plan.compareAt)}</span>
                </div>
                <p className="rounded-xl bg-navy-50 px-3 py-2 text-xs font-bold text-navy-800">{plan.highlight}</p>
                <ul className="space-y-2 pt-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-navy-700">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 pt-2">
                <ButtonLink to="/products" variant={plan.featured ? 'gold' : 'primary'} className="w-full">
                  اشترك في الباقة الآن أونلاين
                </ButtonLink>
                <a
                  href="#parent-form"
                  onClick={() => setSelectedPlan(plan.title)}
                  className="block w-full rounded-xl border border-navy-200 py-2 text-center text-xs font-bold text-navy-700 hover:bg-navy-50"
                >
                  أو احجز عبر نموذج ولي الأمر بالأسفل
                </a>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Parent Lead Form */}
      <Card id="parent-form" className="mx-auto max-w-2xl space-y-5 border-2 border-navy-100 p-6 sm:p-8">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-extrabold text-navy-950">ابدأ خطة تعليم البرمجة لطفلك الآن</h2>
          <p className="text-xs text-navy-600">
            املأ البيانات وسيتم التواصل معك فوراً لتحديد أنسب مستوى وموعد للمحاضرتين الأسبوعيتين
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="اسم ولي الأمر *"
              required
              placeholder="مثال: أ. أحمد محمد"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
            />
            <Input
              label="رقم التليفون / واتساب *"
              type="tel"
              required
              dir="ltr"
              placeholder="01000000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="عمر الطفل (من 6 إلى 17 سنة) *"
              type="number"
              min={6}
              max={17}
              required
              dir="ltr"
              placeholder="11"
              value={childAge}
              onChange={(e) => setChildAge(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-navy-700">الباقة المطلوبة</label>
              <select
                value={selectedPlan}
                onChange={(e) => setSelectedPlan(e.target.value)}
                className="h-10 w-full rounded-xl border border-navy-200 bg-white px-3 text-sm text-navy-900"
              >
                {PLANS.map((p) => (
                  <option key={p.id} value={p.title}>
                    {p.title} — {formatEgp(p.price)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-navy-700">هل متاح كمبيوتر أو لاب توب أو تابلت؟ *</p>
            <div className="grid grid-cols-2 gap-3">
              {(['نعم متاح', 'لا غير متاح'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setHasDevice(opt)}
                  className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                    hasDevice === opt
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {submitted && (
            <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              تم تجهيز بيانات الحجز وفتح واتساب الأكاديمية. يمكنك أيضاً إتمام الدفع مباشرة من صفحة المنتجات الرقمية.
            </div>
          )}

          <Button type="submit" variant="gold" className="w-full py-3 text-sm font-extrabold">
            <MessageCircle className="h-4 w-4" />
            ابدأ خطة تعليم البرمجة لطفلك عبر واتساب
          </Button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-navy-500">
            <Lock className="h-3.5 w-3.5" />
            نحن نحافظ على خصوصيتك. بياناتك آمنة ولن يتم مشاركتها مع أي جهة.
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          </p>
        </form>
      </Card>
    </div>
  )
}
