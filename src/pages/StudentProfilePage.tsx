import { useEffect, useState, type FormEvent } from 'react'
import { Award, Copy, Gift, Wallet, X } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { ScheduleBoard } from '@/components/ScheduleBoard'
import { GoldBadge, Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FileInput, Input, Select } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { deduplicateStudentCerts, getBestAttemptScore, useMyAttempts, useMyCertificates } from '@/features/exams/useExams'
import { useMyPayments } from '@/features/payments/usePayments'
import { useChangeMyAvatar, useUpdateMyProfile } from '@/features/profile/useProfile'
import { useMyScholarshipEnrollments } from '@/features/scholarship/useScholarship'
import { educationStageLabels, gradeLabel, gradesPerStage, occupationLabels } from '@/lib/labels'
import { avatarUrl } from '@/lib/storage'
import { formatEgp, getErrorMessage } from '@/lib/utils'
import type { EducationStage, Occupation } from '@/types/db'

export function StudentProfilePage() {
  const { user, profile, isStaff } = useAuth()
  const updateProfile = useUpdateMyProfile(user?.id)
  const changeAvatar = useChangeMyAvatar(user?.id)
  const { data: scholarships = [] } = useMyScholarshipEnrollments(user?.id)
  const { data: rawMyCerts = [] } = useMyCertificates(user?.id)
  const { data: myAttempts = [] } = useMyAttempts(user?.id)
  const { data: myPayments = [] } = useMyPayments(user?.id)

  const myCerts = deduplicateStudentCerts(rawMyCerts)
  const issuedCerts = myCerts.filter((c) => c.status === 'issued')
  const pendingFeeCerts = myCerts.filter((c) => c.status === 'pending_fee')
  const totalCertDebt = pendingFeeCerts.reduce((sum, c) => sum + (Number(c.fee_egp) || 0), 0)

  const activeScholarship = scholarships.find((s) => s.status === 'approved' || s.status === 'completed')
  const scholarshipPaid = activeScholarship
    ? myPayments
        .filter((p) => p.scholarship_enrollment_id === activeScholarship.id && p.status === 'approved')
        .reduce((sum, p) => sum + (Number(p.amount_egp) || 0), 0)
    : 0
  const scholarshipRemaining = activeScholarship
    ? Math.max(0, Number(activeScholarship.total_price_egp) - scholarshipPaid)
    : 0

  const hasGold = Boolean(activeScholarship)
  const [certsModalOpen, setCertsModalOpen] = useState(false)
  const [debtsModalOpen, setDebtsModalOpen] = useState(false)

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [occupation, setOccupation] = useState<Occupation>('school_student')
  const [institutionName, setInstitutionName] = useState('')
  const [educationStage, setEducationStage] = useState<EducationStage>('preparatory')
  const [gradeLevel, setGradeLevel] = useState<number>(1)
  const [birthDate, setBirthDate] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [copiedRef, setCopiedRef] = useState(false)

  const refUrl = profile?.referral_code
    ? `${window.location.origin}/signup?ref=${profile.referral_code}`
    : ''

  useEffect(() => {
    if (!profile) return
    setFullName(profile.full_name)
    setPhone(profile.phone)
    setOccupation(profile.occupation)
    setInstitutionName(profile.institution_name)
    setEducationStage(profile.education_stage ?? 'preparatory')
    setGradeLevel(profile.grade_level ?? 1)
    setBirthDate(profile.birth_date ?? '')
  }, [profile])

  const showSchoolFields = occupation === 'school_student'
  const showInstitution =
    occupation === 'school_student' || occupation === 'university_student' || occupation === 'teacher'
  const maxGrade = occupation === 'school_student' ? gradesPerStage[educationStage] : 7

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    setError('')
    try {
      await updateProfile.mutateAsync({
        full_name: fullName.trim(),
        phone: phone.trim(),
        occupation,
        institution_name: showInstitution ? institutionName.trim() : '',
        education_stage: showSchoolFields ? educationStage : null,
        grade_level:
          occupation === 'school_student' || occupation === 'university_student'
            ? Math.min(gradeLevel, maxGrade)
            : null,
        birth_date: birthDate || null,
      })
      if (avatarFile) {
        await changeAvatar.mutateAsync({
          file: avatarFile,
          previousPath: profile?.avatar_path ?? null,
        })
        setAvatarFile(null)
      }
      setMessage('تم حفظ بياناتك بنجاح')
    } catch (err) {
      setError(getErrorMessage(err, 'تعذر حفظ البيانات'))
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">الملف الشخصي</h1>
        <div className="flex flex-wrap items-center gap-2">
          {!isStaff && (
            <ButtonLink to="/instructor/apply" size="sm" variant="outline">
              التقديم كمدرب بالأكاديمية
            </ButtonLink>
          )}
          {hasGold && <GoldBadge />}
        </div>
      </div>

      {/* Achievements & Expenses Dashboard Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col justify-between gap-3 border-gold-200 bg-gold-50/40">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-navy-900">
              <Award className="h-5 w-5 text-gold-600" />
              <h2 className="text-base font-bold">شهاداتي وإنجازاتي</h2>
            </div>
            <p className="text-xs text-navy-600">
              لديك <strong>{issuedCerts.length}</strong> شهادة معتمدة جاهزة للتحميل والمشاركة.
            </p>
            {myCerts.length > 0 && (
              <div className="space-y-1 pt-1">
                {myCerts.map((cert) => {
                  const score = getBestAttemptScore(myAttempts, cert.exam_id)
                  if (score === null) return null
                  return (
                    <div
                      key={cert.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-navy-800"
                    >
                      <span className="truncate">{cert.title_ar}</span>
                      <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                        {score}%
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          <Button size="sm" variant="gold" onClick={() => setCertsModalOpen(true)}>
            عرض شهاداتي ({issuedCerts.length})
          </Button>
        </Card>

        <Card className="flex flex-col justify-between gap-3 border-navy-200">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-navy-900">
              <Wallet className="h-5 w-5 text-navy-700" />
              <h2 className="text-base font-bold">مصاريفي والرسوم المستحقة</h2>
            </div>
            {pendingFeeCerts.length > 0 ? (
              <p className="text-xs font-semibold text-amber-800">
                رسوم شهادات مستحقة: <strong>{formatEgp(totalCertDebt)}</strong> ({pendingFeeCerts.length} شهادة)
              </p>
            ) : (
              <p className="text-xs text-emerald-700">لا توجد رسوم شهادات متأخرة عليك ✓</p>
            )}
            {activeScholarship && (
              <p className="text-xs text-navy-700">
                المنحة الشاملة — المدفوع: <strong>{formatEgp(scholarshipPaid)}</strong> • المتبقي:{' '}
                <strong className="text-rose-700">{formatEgp(scholarshipRemaining)}</strong>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingFeeCerts.length > 0 && (
              <Button size="sm" variant="gold" onClick={() => setDebtsModalOpen(true)}>
                سداد الرسوم ({formatEgp(totalCertDebt)})
              </Button>
            )}
            {activeScholarship && scholarshipRemaining > 0 && (
              <ButtonLink to="/student/scholarship" size="sm" variant="outline">
                سداد قسط المنحة
              </ButtonLink>
            )}
          </div>
        </Card>
      </div>

      {certsModalOpen && (
        <div
          onClick={() => setCertsModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                <Award className="h-5 w-5 text-gold-600" />
                شهاداتي وإنجازاتي ({issuedCerts.length})
              </h3>
              <button
                type="button"
                onClick={() => setCertsModalOpen(false)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {issuedCerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-navy-500">
                لم تصدر لك شهادات معتمدة بعد. يمكنك اجتياز الاختبارات من صفحة الشهادات.
              </p>
            ) : (
              <div className="space-y-6">
                {issuedCerts.map((cert) => {
                  const score = getBestAttemptScore(myAttempts, cert.exam_id)
                  return (
                    <div key={cert.id} className="space-y-2">
                      {score !== null && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-200 bg-gold-50/70 px-3 py-1.5 text-xs font-bold text-navy-900">
                          <span>شهادة امتحان: {cert.title_ar}</span>
                          <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
                            النتيجة: {score}%
                          </span>
                        </div>
                      )}
                      <CertificateCard cert={cert} />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {debtsModalOpen && (
        <div
          onClick={() => setDebtsModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                <Wallet className="h-5 w-5 text-gold-600" />
                الرسوم المستحقة ({formatEgp(totalCertDebt)})
              </h3>
              <button
                type="button"
                onClick={() => setDebtsModalOpen(false)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              {pendingFeeCerts.map((cert) => (
                <CertificateCard key={cert.id} cert={cert} ignoreDismiss />
              ))}
            </div>
          </div>
        </div>
      )}

      {profile?.referral_code && (
        <Card tone="navy" className="pattern-grid-dark flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="gold">
                <Gift className="h-3.5 w-3.5" />
                نقاطي: {profile.points} نقطة
              </Pill>
              <span className="text-xs text-navy-200" dir="ltr">
                كود الإحالة: <strong className="text-gold-300">{profile.referral_code}</strong>
              </span>
            </div>
            <p className="text-xs text-navy-200">شارك رابط الدعوة مع أي صديق لتحصلا معاً على نقاط عند التسجيل.</p>
          </div>
          <Button
            size="sm"
            variant="gold"
            onClick={() => {
              navigator.clipboard.writeText(refUrl)
              setCopiedRef(true)
              setTimeout(() => setCopiedRef(false), 2000)
            }}
          >
            <Copy className="h-4 w-4" />
            {copiedRef ? 'تم النسخ ✓' : 'نسخ رابط الدعوة'}
          </Button>
        </Card>
      )}

      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <FileInput
            label="الصورة الشخصية"
            shape="circle"
            accept="image/jpeg,image/png,image/webp"
            currentUrl={avatarUrl(profile?.avatar_path)}
            file={avatarFile}
            onChange={setAvatarFile}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="الاسم الكامل" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input
              label="رقم الهاتف *"
              type="tel"
              inputMode="numeric"
              pattern="[0-9+]*"
              minLength={10}
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ''))}
              dir="ltr"
            />
            <div className="space-y-1">
              <Select
                label="الصفة / المرحلة"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value as Occupation)}
                options={Object.entries(occupationLabels).map(([value, label]) => ({ value, label }))}
              />
              {profile?.role === 'instructor' || profile?.role === 'admin' ? (
                <p className="text-[11px] font-bold text-emerald-700">
                  {profile.role === 'admin' ? 'مدير النظام (أدمن) ✓' : 'مدرب معتمد بالأكاديمية ✓'}
                </p>
              ) : (
                <p className="text-[11px] text-navy-500">
                  تحديد الصفة هنا للتعريف فقط ولا يمنح صلاحيات مدرب. للحصول على صلاحيات المدرب، يجب{' '}
                  <a href="/instructor/apply" className="font-bold text-gold-700 hover:underline">
                    تقديم طلب انضمام كمدرب
                  </a>{' '}
                  وانتظار موافقة الإدارة.
                </p>
              )}
            </div>
            <Input
              label="تاريخ الميلاد"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              dir="ltr"
            />
          </div>

          {showInstitution && (
            <Input
              label={
                occupation === 'university_student'
                  ? 'اسم الجامعة / الكلية'
                  : occupation === 'teacher'
                    ? 'اسم المدرسة / جهة العمل'
                    : 'اسم المدرسة'
              }
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
            />
          )}

          {(occupation === 'school_student' || occupation === 'university_student') && (
            <div className="grid gap-4 sm:grid-cols-2">
              {showSchoolFields && (
                <Select
                  label="المرحلة الدراسية"
                  value={educationStage}
                  onChange={(e) => setEducationStage(e.target.value as EducationStage)}
                  options={Object.entries(educationStageLabels).map(([value, label]) => ({ value, label }))}
                />
              )}
              <Select
                label={occupation === 'school_student' ? 'الصف الدراسي' : 'الفرقة الدراسية'}
                value={String(Math.min(gradeLevel, maxGrade))}
                onChange={(e) => setGradeLevel(Number(e.target.value))}
                options={Array.from({ length: maxGrade }, (_, i) => {
                  const g = i + 1
                  return { value: String(g), label: gradeLabel(g, showSchoolFields ? educationStage : null) }
                })}
              />
            </div>
          )}

          {message && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
          {error && <p className="text-sm text-rose-600">{error}</p>}

          <Button type="submit" loading={updateProfile.isPending || changeAvatar.isPending}>
            حفظ التغييرات
          </Button>
        </form>
      </Card>

      <ScheduleBoard enrolledOnly />
    </div>
  )
}
