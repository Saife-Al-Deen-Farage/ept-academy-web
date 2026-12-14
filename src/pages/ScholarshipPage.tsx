import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Crown, FileText, Sparkles } from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { ageFromBirthDate, splitInstallments } from '@/features/scholarship/installments'
import {
  useMyScholarshipEnrollments,
  useRequestScholarship,
  useScholarship,
} from '@/features/scholarship/useScholarship'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp, getErrorMessage } from '@/lib/utils'

export function ScholarshipPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const { data: program, isLoading } = useScholarship('comprehensive')
  const { data: myEnrollments = [] } = useMyScholarshipEnrollments(user?.id)
  const requestScholarship = useRequestScholarship()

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
              {subjects.map((item) => (
                <li key={item.id} className="flex items-start gap-2.5 rounded-xl bg-navy-50/60 p-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                  <div>
                    <p className="text-sm font-bold text-navy-900">{item.name_ar}</p>
                    {item.description_ar && <p className="text-xs text-navy-600">{item.description_ar}</p>}
                  </div>
                </li>
              ))}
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
                      <img src={img} alt={skill.name_ar} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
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
    </div>
  )
}
