import { useParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useCertificateByCode } from '@/features/exams/useExams'

export function VerifyCertificatePage() {
  const { code } = useParams<{ code: string }>()
  const { data: cert, isLoading, isError } = useCertificateByCode(code)

  if (isLoading) return <p className="text-sm text-navy-500">جاري التحقق من الشهادة...</p>

  if (isError) {
    return (
      <EmptyState
        title="تعذر الاتصال للتحقق من الشهادة"
        description="حدث خطأ أثناء جلب بيانات الشهادة، يرجى تحديث الصفحة والمحاولة مرة أخرى."
        action={<ButtonLink to="/">الذهاب إلى موقع الأكاديمية</ButtonLink>}
      />
    )
  }

  if (!cert || cert.status !== 'issued') {
    return (
      <EmptyState
        title="الشهادة غير موجودة أو غير مفعّلة بعد"
        description="تأكد من رمز الشهادة أو تواصل مع إدارة أكاديمية EPT."
        action={<ButtonLink to="/">الذهاب إلى موقع الأكاديمية</ButtonLink>}
      />
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-emerald-700">
          <ShieldCheck className="h-6 w-6" />
          <h1 className="text-xl font-bold">شهادة موثّقة وصحيحة</h1>
        </div>
        <ButtonLink to="/" variant="gold" size="sm">
          زيارة موقع الأكاديمية
        </ButtonLink>
      </div>

      <CertificateCard cert={cert} showActions={false} />
    </div>
  )
}
