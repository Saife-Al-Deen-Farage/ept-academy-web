import { useEffect, useState, type FormEvent } from 'react'
import { Copy, Gift } from 'lucide-react'
import { ScheduleBoard } from '@/components/ScheduleBoard'
import { GoldBadge, Pill } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FileInput, Input, Select } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useChangeMyAvatar, useUpdateMyProfile } from '@/features/profile/useProfile'
import { useMyScholarshipEnrollments } from '@/features/scholarship/useScholarship'
import { educationStageLabels, gradeLabel, gradesPerStage, occupationLabels } from '@/lib/labels'
import { avatarUrl } from '@/lib/storage'
import { getErrorMessage } from '@/lib/utils'
import type { EducationStage, Occupation } from '@/types/db'

export function StudentProfilePage() {
  const { user, profile } = useAuth()
  const updateProfile = useUpdateMyProfile(user?.id)
  const changeAvatar = useChangeMyAvatar(user?.id)
  const { data: scholarships = [] } = useMyScholarshipEnrollments(user?.id)

  const hasGold = scholarships.some((s) => s.status === 'approved' || s.status === 'completed')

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
        {hasGold && <GoldBadge />}
      </div>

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
            <Input label="رقم الهاتف" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
            <Select
              label="الصفة / المرحلة"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value as Occupation)}
              options={Object.entries(occupationLabels).map(([value, label]) => ({ value, label }))}
            />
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

      <ScheduleBoard />
    </div>
  )
}
