import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Crown, FileText, Sparkles } from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useBankSettings } from '@/features/settings/useSettings'
import { useMyVipSubscriptions, useSubscribeVipPlan, useVipPlans } from '@/features/vip/useVip'
import { paymentMethodLabels } from '@/lib/labels'
import { ageFromBirthDate, splitInstallments } from '@/features/scholarship/installments'
import {
  useMyScholarshipEnrollments,
  useRequestScholarship,
  useScholarship,
} from '@/features/scholarship/useScholarship'
import { publicMediaUrl } from '@/lib/storage'
import { extractInstaPayUrl, formatEgp, getErrorMessage } from '@/lib/utils'
import type { PaymentMethod, VipPlan } from '@/types/db'

export function ScholarshipPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const { data: program, isLoading } = useScholarship('comprehensive')
  const { data: myEnrollments = [] } = useMyScholarshipEnrollments(user?.id)
  const requestScholarship = useRequestScholarship()
  const { data: vipPlans = [] } = useVipPlans(false)
  const { data: myVipSubs = [] } = useMyVipSubscriptions(user?.id)
  const subscribeVip = useSubscribeVipPlan()
  const { data: bank } = useBankSettings()
  const [selectedVip, setSelectedVip] = useState<VipPlan | null>(null)
  const [vipMethod, setVipMethod] = useState<PaymentMethod>('vodafone_cash')
  const [vipSender, setVipSender] = useState('')
  const [vipFile, setVipFile] = useState<File | null>(null)
  const [vipDone, setVipDone] = useState(false)
  const [vipErr, setVipErr] = useState('')

  const [installmentsCount, setInstallmentsCount] = useState<number>(3)
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [guardianName, setGuardianName] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل بيانات المنحة...</p>
  if (!program) return <EmptyState title="المنحة الشاملة غير متاحة حالياً" />

  const subjects = program.scholarship_items.filter((i) => i.kind === 'subject')
  const skills = program.scholarship_items.filter((i) => i.kind === 'skill')
  const existing = myEnrollments.find((e) => e.program_id === program.id && e.status !== 'cancelled' && e.status !== 'rejected')
  const age = ageFromBirthDate(birthDate || profile?.birth_date)
  const outOfAge = age !== null && (age < program.age_min || age > program.age_max)
  const validOption = program.installment_options.includes(installmentsCount)
    ? installmentsCount
    : program.installment_options[0] ?? 3
  const split = splitInstallments(program.total_price_egp, validOption)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) {
      navigate('/signin')
      return
    }
    if (!program) return
    const age = ageFromBirthDate(birthDate || null)
    if (age !== null && age < 18 && (guardianName.trim().length < 2 || guardianPhone.replace(/\D/g, '').length < 8)) {
      setError('يرجى إدخال اسم ورقم هاتف ولي الأمر لمن هم أقل من 18 سنة.')
      return
    }
    setError('')
    try {
      await requestScholarship.mutateAsync({
        programId: program.id,
        studentId: user.id,
        installmentsCount: validOption,
        studentBirthDate: birthDate || null,
        guardianName,
        guardianPhone,
        note,
      })
      setSuccess(true)
    } catch (err) {
      setError(getErrorMessage(err, 'تعذر إرسال طلب المنحة'))
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <Card tone="navy" className="pattern-grid-dark">
        <div className="grid items-center gap-6 lg:grid-cols-[1.2fr_0.9fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="gold">
                <Crown className="h-3.5 w-3.5" />
                عضوية ذهبية للمشاركين
              </Pill>
              <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                السن: {program.age_min} – {program.age_max} سنة
              </Pill>
              {program.total_hours > 0 && (
                <Pill tone="neutral" className="bg-white/10 text-white ring-white/20">
                  {program.total_hours} ساعة تدريبية
                </Pill>
              )}
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">{program.title_ar}</h1>
            {program.tagline_ar && <p className="text-sm text-navy-100 sm:text-base">{program.tagline_ar}</p>}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <span className="text-xl font-bold text-gold-400">{formatEgp(program.total_price_egp)}</span>
              <span className="text-sm text-navy-200">
                متاح التقسيط على {program.installment_options.join(' أو ')} أقساط
              </span>
            </div>
          </div>
          {publicMediaUrl(program.cover_path) && (
            <img
              src={publicMediaUrl(program.cover_path) ?? undefined}
              alt={program.title_ar}
              className="max-h-60 w-full rounded-2xl bg-navy-950/30 object-contain"
            />
          )}
        </div>
      </Card>

      {/* Summary box */}
      {program.summary_ar && (
        <Card tone="gold" className="space-y-2">
          <div className="flex items-center gap-2 text-navy-950">
            <Sparkles className="h-5 w-5 text-gold-700" />
            <h2 className="text-lg font-bold">الخلاصة باختصار</h2>
          </div>
          <p className="text-sm leading-relaxed text-navy-900 sm:text-base">{program.summary_ar}</p>
        </Card>
      )}

      {program.offers_ar && (
        <Card className="border-emerald-200 bg-emerald-50/70">
          <h2 className="text-base font-bold text-emerald-900">عروض خاصة على المنحة</h2>
          <p className="mt-1 text-sm text-emerald-800 whitespace-pre-line">{program.offers_ar}</p>
        </Card>
      )}

      {/* Flexible Kids Subscription Plans & Lecture Format */}
      <Card className="space-y-4 border-gold-300 bg-gold-50/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-navy-950">الفرق بين الاشتراك الشهري والمنحة الشاملة (ونظام التيم)</h2>
            <p className="text-xs text-navy-600">
              معدل المحاضرات: <strong className="text-navy-950">4 محاضرات في الشهر</strong> — مدة المحاضرة:{' '}
              <strong className="text-navy-950">ساعتان (الساعة الأولى شرح + الساعة الثانية تطبيق عملي)</strong> — ومع
              حساب شخصي للكتب وحافظة أعمال وشهادات معتمدة لكل دورة بعد اجتياز اختبارها على الموقع.
            </p>
          </div>
          <ButtonLink to="/kids-coding" variant="gold" size="sm">
            صفحة دبلومة الأطفال وحجز المستوى
          </ButtonLink>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-navy-100 bg-white p-4">
            <p className="text-xs font-bold text-navy-500">اشتراك شهري — طالب على جهاز لوحده</p>
            <p className="mt-1 text-xl font-extrabold text-navy-950">500 ج.م / شهرياً</p>
            <p className="mt-1 text-xs text-navy-600">4 محاضرات × ساعتان (كمبيوتر + ICDL + Scratch ومشاريع، بدون أردوينو).</p>
          </div>
          <div className="rounded-xl border-2 border-gold-400 bg-white p-4">
            <p className="text-xs font-bold text-gold-700">تيم شهري — 2 أصحاب على جهاز واحد (خصم 400 ج.م)</p>
            <p className="mt-1 text-xl font-extrabold text-navy-950">
              600 ج.م / شهرياً <span className="text-xs font-normal text-navy-400 line-through">1,000 ج.م</span>
            </p>
            <p className="mt-1 text-xs text-navy-600">300 ج.م فقط للفرد — يتشاركان الجهاز والمشاريع في مسار البرمجة.</p>
          </div>
          <div className="rounded-xl border border-navy-100 bg-white p-4">
            <p className="text-xs font-bold text-navy-700">المنحة الشاملة المتكاملة (الاشتراك السنوي — فردي)</p>
            <p className="mt-1 text-xl font-extrabold text-navy-950">7,000 ج.م / سنوياً</p>
            <p className="mt-1 text-xs text-navy-600">
              منهج تقني كامل طوال السنة: صيانة، أنظمة تشغيل، برمجة، تطبيقات، مونتاج، تصميم، وأردوينو وروبوتيكس ضمن الرسوم.
            </p>
          </div>
          <div className="rounded-xl border-2 border-emerald-400 bg-white p-4">
            <p className="text-xs font-bold text-emerald-700">تيم الاشتراك السنوي للمنحة (خصم 4,000 ج.م)</p>
            <p className="mt-1 text-xl font-extrabold text-navy-950">
              5,000 ج.م / سنوياً للفرد <span className="text-xs font-normal text-navy-400 line-through">7,000 ج.م</span>
            </p>
            <p className="mt-1 text-xs text-navy-600">
              10,000 ج.م للاثنين بدلاً من 14,000 ج.م — يتشاركان نفس الجهاز والمشاريع والمنهج التقني الكامل.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/products" variant="primary" size="sm">
            اشترك وادفع أونلاين الآن (500 / 600 / 7,000 / 10,000 ج.م)
          </ButtonLink>
        </div>
      </Card>

      {program.description_ar && (
        <Card className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">تفاصيل الخطة</h2>
          <p className="text-sm leading-relaxed text-navy-700 whitespace-pre-line">{program.description_ar}</p>
        </Card>
      )}

      {/* Subjects & Skills */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-navy-900">المواد الدراسية</h2>
          {subjects.length === 0 ? (
            <p className="text-sm text-navy-500">سيتم إضافة المواد قريباً.</p>
          ) : (
            <ul className="space-y-2.5">
              {subjects.map((item) => {
                const img = publicMediaUrl(item.image_path)
                return (
                  <li key={item.id} className="flex items-center gap-3 rounded-xl bg-navy-50/60 p-3">
                    {img ? (
                      <img src={img} alt={item.name_ar} className="h-14 w-24 shrink-0 rounded-lg bg-navy-950/5 object-contain" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-navy-900">{item.name_ar}</p>
                      {item.description_ar && <p className="text-xs text-navy-600">{item.description_ar}</p>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-navy-900">المهارات المكتسبة</h2>
          {skills.length === 0 ? (
            <p className="text-sm text-navy-500">سيتم إضافة المهارات قريباً.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {skills.map((skill) => {
                const img = publicMediaUrl(skill.image_path)
                return (
                  <div key={skill.id} className="flex items-center gap-3 rounded-xl border border-navy-100 p-3">
                    {img ? (
                      <img src={img} alt={skill.name_ar} className="h-14 w-24 shrink-0 rounded-lg bg-navy-950/5 object-contain" />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gold-100 text-gold-700 font-bold">
                        ★
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-navy-900">{skill.name_ar}</p>
                      {skill.description_ar && <p className="text-xs text-navy-500">{skill.description_ar}</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Requirements & Benefits */}
      <div className="grid gap-6 md:grid-cols-2">
        {program.requirements.length > 0 && (
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-navy-700" />
              <h2 className="text-lg font-bold text-navy-900">الأوراق والمستندات المطلوبة</h2>
            </div>
            <ul className="list-disc space-y-1.5 pr-5 text-sm text-navy-700">
              {program.requirements.map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          </Card>
        )}

        {program.benefits.length > 0 && (
          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-navy-900">ماذا ستستفيد من المنحة؟</h2>
            <ul className="space-y-2">
              {program.benefits.map((ben, idx) => (
                <li key={idx} className="flex items-center gap-2 text-sm text-navy-800">
                  <Crown className="h-4 w-4 shrink-0 text-gold-600" />
                  <span>{ben}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {/* Enrollment form */}
      <Card id="apply" className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">التقديم في المنحة الشاملة</h2>

        {existing ? (
          <div className="space-y-3 rounded-xl bg-navy-50 p-4">
            <p className="text-sm font-medium text-navy-900">لديك طلب حالي في المنحة الشاملة.</p>
            <ButtonLink to="/student/scholarship" variant="primary">
              متابعة طلبك والأقساط
            </ButtonLink>
          </div>
        ) : success ? (
          <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-emerald-900">
            <p className="font-semibold">تم إرسال طلب التقديم بنجاح!</p>
            <ButtonLink to="/student/scholarship" variant="primary">
              الانتقال إلى صفحة منحتي والأقساط
            </ButtonLink>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="خطة الأقساط"
                value={String(validOption)}
                onChange={(e) => setInstallmentsCount(Number(e.target.value))}
                options={program.installment_options.map((opt) => ({
                  value: String(opt),
                  label: `${opt} أقساط (${formatEgp(Math.round(program.total_price_egp / opt))} تقريباً للقسط)`,
                }))}
              />
              <Input
                label="تاريخ الميلاد"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                dir="ltr"
              />
              <Input
                label="اسم ولي الأمر (مطلوب لمن هم أقل من 18 سنة)"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
              />
              <Input
                label="رقم هاتف ولي الأمر"
                type="tel"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                dir="ltr"
              />
            </div>

            {outOfAge && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                تنبيه: العمر المحسوب ({age} سنة) خارج النطاق المعتاد ({program.age_min}–{program.age_max} سنة)،
                يمكنك إرسال الطلب وسيراجعه الأدمن.
              </p>
            )}

            <div className="rounded-xl bg-navy-50/70 p-3 text-xs text-navy-700">
              <p className="font-bold mb-1">تفصيل الأقساط المختارة:</p>
              <div className="flex flex-wrap gap-3">
                {split.map((amt, i) => (
                  <span key={i}>
                    قسط {i + 1}: <strong>{formatEgp(amt)}</strong>
                  </span>
                ))}
              </div>
            </div>

            <Textarea
              label="ملاحظات إضافية (اختياري)"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            {error && <p className="text-sm text-rose-600">{error}</p>}

            <Button type="submit" variant="gold" size="lg" loading={requestScholarship.isPending}>
              {user ? 'إرسال طلب المنحة' : 'سجّل الدخول للتقديم'}
            </Button>
          </form>
        )}
      </Card>

      {/* Monthly VIP Subscription Plans */}
      {vipPlans.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-gold-600" />
            <h2 className="text-xl font-bold text-navy-900">باقات الاشتراك الشهري VIP</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {vipPlans.map((plan) => {
              const nowMs = Date.now()
              const activeSub = myVipSubs.find(
                (s) =>
                  s.plan_id === plan.id &&
                  s.status !== 'rejected' &&
                  (s.status === 'pending' || !s.ends_at || new Date(s.ends_at).getTime() > nowMs),
              )
              return (
                <Card key={plan.id} tone="gold" className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-navy-950">{plan.title_ar}</h3>
                      <Pill tone="gold">{plan.duration_days} يوم</Pill>
                    </div>
                    {plan.description_ar && <p className="text-xs text-navy-700">{plan.description_ar}</p>}
                    <p className="text-xl font-extrabold text-navy-950">{formatEgp(plan.price_egp)}</p>
                    {plan.cert_discount_percent > 0 && (
                      <p className="text-xs font-semibold text-emerald-700">
                        يشمل خصم {plan.cert_discount_percent}% على الشهادات
                      </p>
                    )}
                  </div>
                  {activeSub ? (
                    <span className="rounded-xl bg-white/80 px-3 py-2 text-center text-xs font-bold text-navy-900">
                      {activeSub.status === 'approved' ? 'اشتراكك نشط حالياً ✓' : 'طلب الاشتراك قيد المراجعة'}
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        if (!user) {
                          navigate('/signin')
                          return
                        }
                        setSelectedVip(plan)
                        setVipDone(false)
                      }}
                    >
                      اشترك الآن
                    </Button>
                  )}
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {selectedVip && user && (
        <div
          onClick={() => setSelectedVip(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-bold text-navy-950">الاشتراك في: {selectedVip.title_ar}</h3>
            <div className="space-y-1 rounded-xl bg-navy-50 p-3 text-xs text-navy-800">
              <p className="font-bold">المبلغ المطلوب: {formatEgp(selectedVip.price_egp)}</p>
              <p>
                رقم الهاتف / فودافون كاش للتحويل:{' '}
                <strong dir="ltr">{bank?.vodafone_cash || '01003164911'}</strong>
              </p>
              {bank?.instapay && extractInstaPayUrl(bank.instapay) && (
                <a
                  href={extractInstaPayUrl(bank.instapay)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex rounded-lg bg-[#6D28D9] px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  الدفع عبر تطبيق InstaPay ↗
                </a>
              )}
            </div>
            {vipDone ? (
              <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                تم إرسال طلب الاشتراك بنجاح! سيتم التفعيل فور مراجعة الإدارة.
              </p>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!vipFile) {
                    setVipErr('يرجى إرفاق صورة الإيصال أولاً')
                    return
                  }
                  setVipErr('')
                  try {
                    await subscribeVip.mutateAsync({
                      planId: selectedVip.id,
                      studentId: user.id,
                      amountEgp: selectedVip.price_egp,
                      method: vipMethod,
                      senderNumber: vipSender,
                      receiptFile: vipFile,
                    })
                    setVipFile(null)
                    setVipDone(true)
                  } catch (err) {
                    setVipErr(getErrorMessage(err, 'تعذر إرسال طلب الاشتراك VIP'))
                  }
                }}
                className="space-y-3"
              >
                <Select
                  label="طريقة الدفع"
                  value={vipMethod}
                  onChange={(e) => setVipMethod(e.target.value as PaymentMethod)}
                  options={Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label }))}
                />
                <Input label="الرقم المحول منه" type="tel" maxLength={20} value={vipSender} onChange={(e) => setVipSender(e.target.value)} dir="ltr" />
                <FileInput label="صورة الإيصال *" required accept="image/*,application/pdf" file={vipFile} onChange={setVipFile} />
                {vipErr && <p className="text-xs font-semibold text-rose-600">{vipErr}</p>}
                <Button type="submit" variant="gold" className="w-full" loading={subscribeVip.isPending}>
                  إرسال الإيصال
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
