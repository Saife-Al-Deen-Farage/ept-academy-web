import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, ShieldCheck } from 'lucide-react'
import { OAuthButtons } from '@/components/OAuthButtons'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox, FileInput, Input, Select } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import {
  educationStageLabels,
  gradeLabel,
  gradesPerStage,
  occupationLabels,
} from '@/lib/labels'
import { getErrorMessage } from '@/lib/utils'
import type { EducationStage, Occupation } from '@/types/db'

export function SignUpPage() {
  const { signUp, signInWithOAuth } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [occupation, setOccupation] = useState<Occupation>('school_student')
  const [institutionName, setInstitutionName] = useState('')
  const [educationStage, setEducationStage] = useState<EducationStage>('preparatory')
  const [gradeLevel, setGradeLevel] = useState<number>(1)
  const urlPromoParam = (searchParams.get('promo') ?? searchParams.get('ref') ?? '').trim().toUpperCase()
  const [birthDate, setBirthDate] = useState('')
  const [referralCode, setReferralCode] = useState(urlPromoParam)

  useEffect(() => {
    if (urlPromoParam) {
      setReferralCode(urlPromoParam)
      try {
        window.localStorage.setItem('ept_pending_promo_code', urlPromoParam)
      } catch {
        // Ignore storage errors
      }
    }
  }, [urlPromoParam])
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  const showSchoolFields = occupation === 'school_student'
  const showInstitution =
    occupation === 'school_student' || occupation === 'university_student' || occupation === 'teacher'
  const maxGrade = occupation === 'school_student' ? gradesPerStage[educationStage] : 7

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (fullName.trim().length < 3) {
      setError('يرجى كتابة الاسم الكامل (3 أحرف على الأقل)')
      return
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('يرجى إدخال رقم هاتف صحيح (10 أرقام على الأقل)')
      return
    }
    if (!termsAccepted) {
      setError('يجب الموافقة على سياسة الخصوصية والشروط للمتابعة')
      return
    }
    if (avatarFile && avatarFile.size > 2 * 1024 * 1024) {
      setError('حجم الصورة الشخصية يتجاوز 2 ميجابايت')
      return
    }
    setError('')
    setInfo('')
    setLoading(true)
    try {
      const result = await signUp({
        email,
        password,
        fullName,
        phone,
        occupation,
        institutionName: showInstitution ? institutionName : '',
        educationStage: showSchoolFields ? educationStage : null,
        gradeLevel:
          occupation === 'school_student' || occupation === 'university_student'
            ? Math.min(gradeLevel, maxGrade)
            : null,
        birthDate: birthDate || null,
        termsAccepted,
        avatarFile,
        referralCode,
      })

      if (!result.hasSession) {
        setInfo('تم إنشاء الحساب! يرجى تأكيد بريدك الإلكتروني من الرسالة المرسلة إليك ثم تسجيل الدخول.')
        return
      }
      navigate('/student/courses')
    } catch (err) {
      const msg = getErrorMessage(err, 'تعذر إنشاء الحساب')
      if (msg.toLowerCase().includes('rate limit')) {
        setError('تم الوصول للحد المؤقت لرسائل البريد الإلكتروني — يمكنك التسجيل فوراً بضغطة واحدة عبر زر "التسجيل عبر Google" بالأسفل.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Card className="space-y-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <BrandLogo size="lg" priority />
          <h1 className="text-xl font-bold text-navy-900">إنشاء حساب طالب جديد</h1>
          <p className="text-xs text-navy-500">املأ بياناتك الأساسية والدراسية لإتمام التسجيل</p>
        </div>

        {info ? (
          <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
            <p>{info}</p>
            <Link to="/signin" className="inline-block font-bold text-navy-800 underline">
              الانتقال إلى تسجيل الدخول
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-gold-300 bg-gold-50/70 p-3.5 text-xs leading-relaxed text-navy-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
              <div className="space-y-0.5">
                <p className="font-extrabold text-navy-950">تنبيه تنظيمي لضمان الشفافية وتكافؤ الفرص</p>
                <p>
                  يُسمح بحساب واحد فقط (بريد إلكتروني واحد) من نفس الجهاز أو الهاتف. في حال تسجيل أكثر من حساب من نفس
                  الجهاز، يتعرض الحساب الزائد أو المكرر للمراجعة والحذف دورياً لضمان شفافية الأعداد الحقيقية ووصول
                  الخدمات والمنح لمستحقيها، مع الحفاظ الكامل على حسابك الأساسي.
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="الاسم الكامل"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="رقم الهاتف *"
                type="tel"
                inputMode="numeric"
                pattern="[0-9+]*"
                minLength={10}
                required
                placeholder="01000000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ''))}
                dir="ltr"
              />
              <Input
                label="البريد الإلكتروني"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
              />
              <Input
                label="كلمة المرور (6 أحرف على الأقل)"
                type="password"
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
              />
              <Select
                label="الصفة / المرحلة"
                value={occupation}
                onChange={(e) => {
                  setOccupation(e.target.value as Occupation)
                  setGradeLevel(1)
                }}
                options={Object.entries(occupationLabels).map(([value, label]) => ({ value, label }))}
              />
              <Input
                label="تاريخ الميلاد (اختياري)"
                type="date"
                max={new Date().toISOString().split('T')[0]}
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
                required={occupation === 'school_student'}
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
                    onChange={(e) => {
                      setEducationStage(e.target.value as EducationStage)
                      setGradeLevel(1)
                    }}
                    options={Object.entries(educationStageLabels).map(([value, label]) => ({ value, label }))}
                  />
                )}
                <Select
                  label={occupation === 'school_student' ? 'الصف الدراسي' : 'الفرقة الدراسية'}
                  value={String(Math.min(gradeLevel, maxGrade))}
                  onChange={(e) => setGradeLevel(Number(e.target.value))}
                  options={Array.from({ length: maxGrade }, (_, i) => {
                    const g = i + 1
                    return {
                      value: String(g),
                      label: gradeLabel(g, showSchoolFields ? educationStage : null),
                    }
                  })}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Input
                label="كود الخصم أو الدعوة (اختياري — لو معاك كود من مسوّق أو صديق)"
                placeholder="مثال: AHMED350"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                dir="ltr"
              />
              {referralCode.trim() !== '' && urlPromoParam !== '' && (
                <p className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                  سيتم ربط حسابك بكود: <span dir="ltr">{referralCode.trim()}</span> ✓
                </p>
              )}
            </div>

            <FileInput
              label="الصورة الشخصية (اختياري — يجب أن تكون لائقة)"
              hint="الحد الأقصى 2 ميجابايت"
              shape="circle"
              accept="image/jpeg,image/png,image/webp"
              file={avatarFile}
              onChange={(f) => {
                if (f && f.size > 2 * 1024 * 1024) {
                  setError('حجم الصورة الشخصية يجب ألا يتعدى 2 ميجابايت')
                  return
                }
                setAvatarFile(f)
              }}
            />

            <Checkbox
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              label={
                <>
                  أوافق على{' '}
                  <Link to="/privacy" target="_blank" className="font-semibold text-navy-700 underline">
                    سياسة الخصوصية وشروط الاستخدام
                  </Link>{' '}
                  وأقر بصحة البيانات المدخلة.
                </>
              }
            />

            <Button type="submit" variant="gold" size="lg" className="w-full" loading={loading}>
              <Mail className="h-4 w-4" />
              إنشاء الحساب بالبريد الإلكتروني
            </Button>
          </form>
        )}

        {error && <p className="text-sm font-medium text-rose-600">{error}</p>}

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-navy-100" />
          <span className="mx-3 text-xs text-navy-400">أو التسجيل السريع عبر</span>
          <div className="flex-grow border-t border-navy-100" />
        </div>

        <OAuthButtons
          mode="signup"
          onSelect={(provider) => signInWithOAuth(provider).catch((e) => setError(getErrorMessage(e)))}
        />

        <p className="text-center text-sm text-navy-600">
          لديك حساب بالفعل؟{' '}
          <Link to="/signin" className="font-semibold text-navy-800 hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      </Card>
    </div>
  )
}
