import { QRCodeSVG } from 'qrcode.react'
import { Award, Download, ExternalLink, Lock, Mail, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatDateAr, formatEgp } from '@/lib/utils'
import type { Certificate } from '@/types/db'

export function CertificateCard({
  cert,
  showActions = true,
}: {
  cert: Certificate
  showActions?: boolean
}) {
  const verifyUrl = `${window.location.origin}/verify/${cert.cert_code}`

  if (cert.status === 'pending_fee') {
    return (
      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950 space-y-2">
        <div className="flex items-center gap-2 font-bold">
          <Lock className="h-5 w-5 text-amber-700" />
          <span>الشهادة محجوبة بسبب وجود رسوم غير مسددة</span>
        </div>
        <p className="text-sm">الشهادة: <strong>{cert.title_ar}</strong></p>
        <p className="text-sm">الرسوم المطلوبة: <strong>{formatEgp(cert.fee_egp)}</strong></p>
        <p className="text-xs text-amber-800">
          تواصل مع الإدارة أو سدّد الرسوم لتفعيل الشهادة وظهور رمز التحقق QR.
        </p>
      </div>
    )
  }

  if (cert.status !== 'issued') {
    return (
      <div className="rounded-2xl border border-navy-200 bg-white p-6 space-y-1">
        <p className="font-bold text-navy-900">{cert.title_ar}</p>
        <p className="text-xs text-navy-500">
          الحالة: {cert.status === 'pending_review' ? 'قيد مراجعة الإدارة' : 'مرفوضة'}
        </p>
      </div>
    )
  }

  const issuedDate = cert.issued_at ? new Date(cert.issued_at) : new Date()
  const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
    cert.title_ar
  )}&organizationName=${encodeURIComponent('EPT Academy')}&issueYear=${issuedDate.getFullYear()}&issueMonth=${
    issuedDate.getMonth() + 1
  }&certId=${encodeURIComponent(cert.cert_code)}&certUrl=${encodeURIComponent(verifyUrl)}`

  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(verifyUrl)}`
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `حصلت على شهادة "${cert.title_ar}" من أكاديمية EPT! يمكنك التحقق منها عبر الرابط:\n${verifyUrl}`
  )}`
  const emailUrl = `mailto:?subject=${encodeURIComponent(
    `شهادة معتمدة من أكاديمية EPT: ${cert.title_ar}`
  )}&body=${encodeURIComponent(
    `مرحباً ${cert.holder_name}،\n\nتهانينا! تم إصدار شهادتك المعتمدة من أكاديمية EPT:\nالشهادة: ${cert.title_ar}\nكود التحقق: ${cert.cert_code}\n\nيمكنك عرض الشهادة وتحميلها PDF أو التحقق منها عبر الرابط التالي:\n${verifyUrl}`
  )}`

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-3xl border-4 p-6 text-white shadow-lift print:shadow-none sm:p-8"
        style={{
          backgroundColor: cert.template_bg_color || '#0B2C71',
          borderColor: cert.template_accent_color || '#F6BC33',
        }}
      >
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Award className="h-6 w-6" style={{ color: cert.template_accent_color || '#F6BC33' }} />
              <span className="text-xs font-bold tracking-wider uppercase" style={{ color: cert.template_accent_color || '#F6BC33' }}>
                EPT ACADEMY CERTIFICATE
              </span>
            </div>
            <p className="text-xs text-white/80">تُمنح هذه الشهادة المعتمدة إلى:</p>
            <h3 className="text-2xl font-bold sm:text-3xl">{cert.holder_name}</h3>
            <p className="text-sm text-white/90">لاجتيازه بنجاح برنامج / اختبار:</p>
            <p className="text-lg font-bold" style={{ color: cert.template_accent_color || '#F6BC33' }}>
              {cert.title_ar}
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-white/75">
              <span>رقم الشهادة: <strong dir="ltr">{cert.cert_code}</strong></span>
              <span>التاريخ: {formatDateAr(cert.issued_at)}</span>
              <span>الجهة: {cert.provider_name}</span>
            </div>
            {cert.rights_text && <p className="text-[11px] text-white/60 pt-1">{cert.rights_text}</p>}
          </div>

          <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-3 text-navy-950 shrink-0 self-start sm:self-center">
            <QRCodeSVG value={verifyUrl} size={110} />
            <span className="text-[10px] font-bold" dir="ltr">{cert.cert_code}</span>
          </div>
        </div>
      </div>

      {showActions && (
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button size="sm" variant="primary" onClick={() => window.print()}>
            <Download className="h-4 w-4" />
            تحميل PDF / طباعة
          </Button>
          <a
            href={linkedInUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A66C2] px-3 text-xs font-semibold text-white hover:opacity-90"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            إضافة إلى LinkedIn
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Share2 className="h-3.5 w-3.5" />
            مشاركة واتساب
          </a>
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1877F2] px-3 text-xs font-semibold text-white hover:opacity-90"
          >
            <Share2 className="h-3.5 w-3.5" />
            مشاركة فيسبوك
          </a>
          <a
            href={emailUrl}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-800 px-3 text-xs font-semibold text-white hover:bg-navy-700"
          >
            <Mail className="h-3.5 w-3.5" />
            إرسال للإيميل
          </a>
        </div>
      )}
    </div>
  )
}
