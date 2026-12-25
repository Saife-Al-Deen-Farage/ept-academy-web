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
  XCircle,
} from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useProducts } from '@/features/products/useProducts'
import { useSiteSettings } from '@/features/settings/useSettings'
import { supabase } from '@/lib/supabase'
import { formatEgp, whatsappLink } from '@/lib/utils'

const BENEFITS = [
  {
    title: 'بناء عقلية تحليلية ومنظمة',
    desc: 'يتعلم يفكر في خطوات حل المشكلات بنفسه في الدراسة والحياة.',
  },
  {
    title: 'يتعلم مهارة مطلوبة في سوق العمل',
    desc: 'البرمجة والذكاء الاصطناعي من أعلى المهارات طلباً في المستقبل.',
  },
  {
    title: 'يستثمر وقت الشاشة في شيء مفيد',
    desc: 'بدل وقت الموبايل والألعاب، يتعلم تطبيق وبناء مشاريع حقيقية بيده.',
  },
  {
    title: 'يبدأ من الصفر تماماً',
    desc: 'لا يحتاج أي خبرة سابقة؛ نبدأ معه خطوة بخطوة حتى إتقان المشاريع واجتياز الاختبارات.',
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
    desc: 'اكتشاف الأخطاء وتصحيحها يزرع فيه الصبر والمثابرة والتجربة.',
  },
  {
    num: 4,
    title: 'ثقة حقيقية بالنفس',
    desc: 'عندما يرى مشروعه يعمل أمامه في الساعة الثانية للتطبيق، يشعر بإنجاز ملموس.',
  },
  {
    num: 5,
    title: 'شهادة معتمدة لكل دورة',
    desc: 'بعد اجتياز اختبار كل دورة على الموقع، يحصل على شهادة معتمدة بكود QR توثق مستواه.',
  },
]

const MONTHLY_TRACKS = [
  'أساسيات الكمبيوتر والتعامل الاحترافي مع الجهاز',
  'منهج ICDL للناشئين وبناء المهارات الرقمية',
  'تأسيس البرمجة والمنطق البرمجي عبر Scratch',
  'تنفيذ مشاريع تطبيقية بيد الطالب وإضافتها لحسابه',
  'لا يشمل Arduino والروبوتيكس أو الصيانة والمونتاج (مخصص لمسار البرمجة فقط)',
]

const SCHOLARSHIP_TRACKS = [
  'صيانة الحاسب ونظام التشغيل (Windows & OS)',
  'أساسيات الكمبيوتر و ICDL الكامل',
  'البرمجة التأسيسية والمتقدمة (Scratch & Python)',
  'تطوير التطبيقات ومواقع الويب (Web & Apps)',
  'التصميم الإبداعي، المونتاج، والذكاء الاصطناعي',
  'الأردوينو والروبوتيكس (Arduino & Robotics) — مشمولة ضمن رسوم المنحة',
]

const PLANS = [
  {
    id: 'monthly-single',
    badge: 'مسار البرمجة — طالب على جهاز لوحده',
    title: 'الاشتراك الشهري — طالب واحد (جهاز مستقل)',
    price: 500,
    compareAt: 700,
    period: 'شهرياً',
    highlight: '4 محاضرات في الشهر × ساعتين (ساعة شرح + ساعة تطبيق عملي) — كمبيوتر + ICDL + Scratch ومشاريع',
    features: [
      '4 محاضرات شهرياً (ساعتان للمحاضرة: ساعة شرح + ساعة تطبيق)',
      'حساب شخصي على المنصة تنزل عليه الكتب والتدريبات',
      'شهادة معتمدة لكل دورة تُضاف لحافظة أعماله بعد اجتياز الاختبار',
    ],
  },
  {
    id: 'monthly-duo',
    badge: 'عرض التيم — 300 ج.م للفرد (وفر 400 ج.م!)',
    title: 'تيم شهري — 2 أصحاب مع بعض على جهاز واحد',
    price: 600,
    compareAt: 1000,
    period: 'شهرياً للاثنين معاً (300 ج.م للفرد)',
    highlight: 'بدلاً من 1,000 ج.م: 600 ج.م فقط للاثنين على نفس الجهاز (300 ج.م للطالب!)',
    featured: true,
    features: [
      '4 محاضرات شهرياً × ساعتين (ساعة شرح + ساعة تطبيق بروح الفريق)',
      'حساب خاص لكل طالب تنزل عليه الكتب والمشاريع',
      'شهادات معتمدة وحافظة أعمال مستقلة لكل طالب بعد اجتياز الاختبارات',
    ],
  },
  {
    id: 'scholarship-single',
    badge: 'المنحة الشاملة — الاشتراك السنوي',
    title: 'المنحة الشاملة المتكاملة (اشتراك سنوي — طالب واحد)',
    price: 7000,
    compareAt: 9500,
    period: 'اشتراك سنوي كامل',
    highlight: 'مش برمجة بس: صيانة + أنظمة تشغيل + برمجة + تطبيقات + مونتاج + تصميم + أردوينو وروبوتيكس طوال السنة',
    features: [
      'منهج تقني شامل يغطي 6 مسارات + الأردوينو والروبوتيكس ضمن الرسوم',
      'حساب دائم بالكتب والمشاريع يبني حافظة أعماله للجامعة ومسابقات الموهوبين',
      'شهادة معتمدة لكل دورة بعد اجتياز اختبارها على الموقع',
    ],
  },
  {
    id: 'scholarship-team',
    badge: 'تيم الاشتراك السنوي — خصم 4,000 ج.م',
    title: 'تيم المنحة الشاملة السنوية (2 صحاب على نفس الجهاز)',
    price: 10000,
    compareAt: 14000,
    period: 'سنوياً للاثنين معاً (5,000 ج.م للفرد)',
    highlight: 'بدلاً من 14,000 ج.م: 5,000 ج.م فقط لكل طالب في نظام التيم',
    featured: true,
    features: [
      'يتشارك الصديقان نفس الجهاز والمشاريع طوال المنحة الشاملة',
      'يشمل كل المسارات: صيانة، OS، برمجة، تطبيقات، مونتاج، تصميم، وأردوينو وروبوتيكس',
      'حافظة أعمال وشهادات معتمدة لكل طالب عند اجتياز اختبارات كل دورة',
    ],
  },
]

export function KidsCodingLandingPage() {
  const { data: products = [] } = useProducts(false)
  const { data: site } = useSiteSettings()
  const kidsProduct = products.find((p) => p.title_ar.includes('دبلومة البرمجة') || p.title_ar.includes('للأطفال'))
  const buyHref = kidsProduct ? `/products?buy=${kidsProduct.id}` : '/products'

  const [parentName, setParentName] = useState('')
  const [phone, setPhone] = useState('')
  const [childAge, setChildAge] = useState('')
  const [hasDevice, setHasDevice] = useState<'نعم متاح' | 'لا غير متاح'>('نعم متاح')
  const [selectedPlan, setSelectedPlan] = useState(PLANS[1].title)
  const [submitted, setSubmitted] = useState(false)
  const [waFallbackUrl, setWaFallbackUrl] = useState('')
  const [leadErr, setLeadErr] = useState('')
  const [savingLead, setSavingLead] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const cleanName = parentName.trim()
    const cleanPhone = phone.trim()
    const phoneDigits = cleanPhone.replace(/\D/g, '')
    if (cleanName.length < 2) {
      setLeadErr('يرجى كتابة اسم ولي الأمر بشكل صحيح.')
      return
    }
    if (phoneDigits.length < 8) {
      setLeadErr('يرجى كتابة رقم هاتف / واتساب صحيح (8 أرقام على الأقل).')
      return
    }
    setLeadErr('')
    setSavingLead(true)
    try {
      const { error } = await supabase.from('leads').insert({
        source: 'kids-coding',
        parent_name: cleanName,
        phone: cleanPhone,
        child_age: Number(childAge) || null,
        has_device: hasDevice === 'نعم متاح',
        selected_plan: selectedPlan,
      })
      if (error) {
        setLeadErr('تعذر تسجيل بياناتك في الموقع: ' + error.message)
      }
    } catch {
      setLeadErr('تعذر الاتصال بالسيرفر، يمكنك الإرسال عبر واتساب بالأسفل.')
    } finally {
      setSavingLead(false)
    }
    const text = [
      'مرحباً أكاديمية EPT، أرغب في حجز خطة تعليم البرمجة والتكنولوجيا للأطفال:',
      `• اسم ولي الأمر: ${cleanName}`,
      `• رقم التليفون: ${cleanPhone}`,
      `• عمر الطفل: ${childAge.trim()} سنة`,
      `• هل متاح جهاز (كمبيوتر/لاب توب): ${hasDevice}`,
      `• الباقة المختارة: ${selectedPlan}`,
    ].join('\n')
    const waUrl = whatsappLink(site?.whatsapp_support || '01003164911', text) || `https://wa.me/201003164911?text=${encodeURIComponent(text)}`
    setWaFallbackUrl(waUrl)
    setSubmitted(true)
    window.open(waUrl, '_blank', 'noopener,noreferrer')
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
                اشتراك شهري أو المنحة الشاملة المتكاملة
              </Pill>
            </div>
            <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl">
              البرمجة مش مجرد كتابة كود…
              <span className="mt-1 block text-gold-400">دي طريقة تفكير بتبني عقلية ناجحة</span>
            </h1>
            <p className="text-sm font-bold text-gold-200 sm:text-base">
              علّم ابنك البرمجة والذكاء الاصطناعي — وساعده يبني عقلية تسبق سنه وتجهزه لمستقبله
            </p>
            <p className="text-sm leading-relaxed text-navy-100 sm:text-base">
              اختر لابنك <strong className="text-white">الاشتراك الشهري</strong> (500 ج.م فردي على جهاز لوحده، أو{' '}
              <strong className="text-gold-300">عرض التيم 2 أصحاب بـ 600 ج.م فقط — 300 ج.م للفرد بدلاً من 1,000 ج.م!</strong>)
              أو <strong className="text-gold-300">المنحة الشاملة المتكاملة (الاشتراك السنوي)</strong> (7,000 ج.م فردي / 5,000 ج.م للفرد في نظام التيم) — بمعدل <strong className="text-white">4 محاضرات في الشهر، المحاضرة ساعتان</strong>.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#plans"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 py-3 text-sm font-bold text-navy-950 transition hover:bg-gold-400"
              >
                قارن الباقات واشترك الآن
              </a>
              <ButtonLink
                to={buyHref}
                variant="outline"
                className="!border-white/40 !bg-white/10 !text-white hover:!bg-white/20"
              >
                الدفع أونلاين من المتجر
              </ButtonLink>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gold-400/30 bg-navy-900/60 p-2">
            <img
              src="/course-covers/kids-coding-boy-hero.png"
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
            <p className="text-sm font-extrabold text-navy-950">4 محاضرات في الشهر (ساعتان للمحاضرة)</p>
            <p className="text-xs text-navy-800">انتظام أسبوعي يبني مهارة الطفل بدون أي ضغط على دروسه المدرسية.</p>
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
        <div className="sm:col-span-3 rounded-xl border border-gold-400/40 bg-gold-50 px-3.5 py-2.5 text-xs font-bold text-navy-950">
          المتطلبات (Requirements): لا يشترط أي خبرة برمجية سابقة (No prior coding experience required) — يتطلب فقط جهاز كمبيوتر أو لاب توب للتطبيق العملي (PC / Laptop required، وفي نظام التيم يكفي جهاز واحد لصديقين).
        </div>
      </Card>

      {/* Why coding shapes personality */}
      <section className="space-y-4">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-navy-950">ليه البرمجة بتفرق في شخصية الطفل؟</h2>
          <p className="mt-1 text-sm text-navy-600">5 مهارات حياتية يكتسبها ابنك أثناء التعلم والتطبيق العملي</p>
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

      {/* Why Invest Now + Portfolio & Student Account */}
      <Card className="space-y-4 border-2 border-navy-200 bg-gradient-to-l from-navy-50 via-white to-gold-50/40">
        <div className="space-y-1.5">
          <Pill tone="gold">استثمار حقيقي في مستقبل ابنك — لا تتأخر</Pill>
          <h2 className="text-xl font-extrabold text-navy-950">
            ماذا سيجني طفلك بعد الاشتراك؟ (حساب شخصي + كتب + حافظة أعمال ترافقه للجامعة)
          </h2>
          <p className="text-xs leading-relaxed text-navy-700 sm:text-sm">
            التكنولوجيا والذكاء الاصطناعي لم يعودا رفاهية أو هواية؛ من يبدأ في هذا السن يواكب العصر ويسبق أقرانه
            بسنوات في التفكير، الثقة بالنفس، والقدرة على الإنتاج والابتكار.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-navy-100 bg-white p-4">
            <p className="text-sm font-bold text-navy-950">1. حساب شخصي + الكتب الرقمية</p>
            <p className="mt-1 text-xs leading-relaxed text-navy-600">
              بمجرد اشتراكه يُنشأ له حسابه الخاص على موقع الأكاديمية، وتنزل عليه الكتب والملخصات والتدريبات الخاصة
              بمستواه أولاً بأول.
            </p>
          </div>
          <div className="rounded-2xl border border-navy-100 bg-white p-4">
            <p className="text-sm font-bold text-navy-950">2. شهادات معتمدة بكود QR</p>
            <p className="mt-1 text-xs leading-relaxed text-navy-600">
              بعد إنهاء كل دورة واجتياز اختبارها على المنصة، يحصل على شهادة معتمدة باسمه موثقة برمز تحقق QR يمكن
              مشاركتها وإثباتها في أي مكان.
            </p>
          </div>
          <div className="rounded-2xl border border-gold-300 bg-gold-50/40 p-4">
            <p className="text-sm font-bold text-navy-950">3. حافظة أعمال (Portfolio) للجامعة والبطولات</p>
            <p className="mt-1 text-xs leading-relaxed text-navy-600">
              كل شهادة وكل مشروع يصنعه يضاف تلقائياً إلى حافظة أعماله على حسابه؛ ومع كل تطور جديد تكبر سابقة
              أعماله، ليصل للجامعة أو مسابقات الموهوبين والبطولات بملف إنجازات ومشاريع جاهز ومُشرّف.
            </p>
          </div>
        </div>
      </Card>

      {/* Comparison: Monthly Coding Track vs Comprehensive Scholarship */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 border-navy-100">
          <div className="flex items-center justify-between gap-2">
            <Pill tone="neutral">الاشتراك الشهري (مسار البرمجة فقط)</Pill>
            <span className="text-sm font-extrabold text-navy-900">500 ج.م فردي / 600 ج.م تيم (300 للفرد)</span>
          </div>
          <h2 className="text-lg font-extrabold text-navy-950">ماذا يتعلم الطفل في الاشتراك الشهري؟</h2>
          <ul className="space-y-2.5">
            {MONTHLY_TRACKS.map((item, idx) => {
              const isExcluded = idx === MONTHLY_TRACKS.length - 1
              return (
                <li key={item} className="flex items-start gap-2.5 rounded-xl bg-navy-50/60 p-3">
                  {isExcluded ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  <span className={`text-sm ${isExcluded ? 'text-navy-500' : 'font-semibold text-navy-900'}`}>
                    {item}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card className="space-y-4 border-2 border-gold-400 bg-gold-50/20">
          <div className="flex items-center justify-between gap-2">
            <Pill tone="gold">المنحة الشاملة (منهج تقني كامل)</Pill>
            <span className="text-sm font-extrabold text-navy-950">7,000 ج.م فردي / 5,000 ج.م للفرد تيم</span>
          </div>
          <h2 className="text-lg font-extrabold text-navy-950">لماذا المنحة الشاملة مختلفة عن أي مكان آخر؟</h2>
          <p className="text-xs leading-relaxed text-navy-700">
            على عكس أي مكان تاني، في المنحة الشاملة ابنك مش بيدرس برمجة بس — بياخد منهج تقني متكامل من الصفر للاحتراف:
          </p>
          <ul className="space-y-2.5">
            {SCHOLARSHIP_TRACKS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 rounded-xl bg-white p-3 shadow-2xs">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span className="text-sm font-semibold text-navy-900">{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      {/* Certificates Guarantee */}
      <Card className="flex flex-wrap items-center justify-between gap-4 border-emerald-200 bg-emerald-50/60">
        <div className="flex items-start gap-3">
          <Award className="mt-0.5 h-7 w-7 shrink-0 text-emerald-700" />
          <div>
            <h3 className="text-base font-extrabold text-emerald-950">شهادة معتمدة لكل دورة بعد اجتياز الاختبار</h3>
            <p className="text-xs text-emerald-800">
              سواء في الاشتراك الشهري أو المنحة الشاملة، يحصل الطالب على شهادة معتمدة لكل دورة ينهيها بمجرد اجتياز
              الاختبارات التي تنزل على الموقع (برمز تحقق QR ورابط LinkedIn).
            </p>
          </div>
        </div>
        <ButtonLink to="/certificates" variant="outline" size="sm">
          استعراض الشهادات والاختبارات
        </ButtonLink>
      </Card>

      {/* Pricing Plans */}
      <section id="plans" className="space-y-5">
        <div className="text-center">
          <Pill tone="gold">نظام الباقات وعروض التيم (Team System)</Pill>
          <h2 className="mt-2 text-2xl font-extrabold text-navy-950">اختر الباقة المناسبة لطفلك</h2>
          <p className="mt-1 text-sm text-navy-600">
            في نظام التيم: يتشارك صديقان نفس الجهاز والمشاريع مع خصم كبير لكليهما
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {PLANS.map((plan, idx) => {
            const planHref = kidsProduct ? `/products?buy=${kidsProduct.id}&tier=${idx}` : '/products'
            return (
            <Card
              key={plan.id}
              className={`flex flex-col justify-between gap-5 ${
                plan.featured ? 'border-2 border-gold-500 ring-2 ring-gold-200' : 'border-navy-100'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Pill tone={plan.featured ? 'gold' : 'neutral'}>{plan.badge}</Pill>
                  {(plan.id === 'monthly-duo' || plan.id === 'scholarship-team') && (
                    <Users className="h-5 w-5 text-gold-600" />
                  )}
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
                <ButtonLink to={planHref} variant={plan.featured ? 'gold' : 'primary'} className="w-full">
                  اشترك وادفع أونلاين الآن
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
          )
          })}
        </div>
      </section>

      {/* Parent Lead Form */}
      <Card id="parent-form" className="mx-auto max-w-2xl space-y-5 border-2 border-navy-100 p-6 sm:p-8">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-extrabold text-navy-950">ابدأ خطة تعليم البرمجة والتكنولوجيا لطفلك</h2>
          <p className="text-xs text-navy-600">
            املأ البيانات وسيتم التواصل معك فوراً لتحديد أنسب مسار وموعد لـ 4 محاضرات في الشهر
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="اسم ولي الأمر *"
              required
              minLength={2}
              placeholder="مثال: أ. أحمد محمد"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
            />
            <Input
              label="رقم التليفون / واتساب *"
              type="tel"
              minLength={8}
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
            <p className="text-xs font-semibold text-navy-700">هل متاح جهاز كمبيوتر أو لاب توب؟ *</p>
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

          {leadErr && (
            <div className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">{leadErr}</div>
          )}

          {submitted && (
            <div className="space-y-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <p>تم تسجيل طلبك بنجاح! يمكنك أيضاً إتمام الدفع مباشرة من صفحة المنتجات الرقمية.</p>
              {waFallbackUrl && (
                <a
                  href={waFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  فتح محادثة واتساب الآن
                </a>
              )}
            </div>
          )}

          <Button type="submit" variant="gold" loading={savingLead} className="w-full py-3 text-sm font-extrabold">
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
