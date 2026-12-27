import { useRef, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Award, CreditCard, Download, ExternalLink, Lock, Mail, Share2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { formatTrainingHoursText, parseCertLayout } from '@/features/exams/certificateTemplates'
import { useCertificateTemplates, useSubmitCertificateFeePayment, useTrackCertificateAction } from '@/features/exams/useExams'
import { useBankSettings } from '@/features/settings/useSettings'
import { paymentMethodLabels } from '@/lib/labels'
import { publicMediaUrl } from '@/lib/storage'
import { extractInstaPayUrl, formatDateAr, formatEgp, fromDateTimeLocal, getErrorMessage } from '@/lib/utils'
import type { Certificate, CertificateTemplate, PaymentMethod } from '@/types/db'

export function CertificateCard({
  cert,
  showActions = true,
  ignoreDismiss = false,
  overrideTemplate,
  overrideBgUrl,
}: {
  cert: Certificate
  showActions?: boolean
  ignoreDismiss?: boolean
  overrideTemplate?: Partial<CertificateTemplate> | null
  overrideBgUrl?: string | null
}) {
  const { user } = useAuth()
  const { data: bank } = useBankSettings()
  const { data: templates = [] } = useCertificateTemplates()
  const submitFee = useSubmitCertificateFeePayment()
  const trackCertAction = useTrackCertificateAction()

  const [payOpen, setPayOpen] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>('vodafone_cash')
  const [senderNumber, setSenderNumber] = useState('')
  const [transferredAt, setTransferredAt] = useState('')
  const [note, setNote] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [payErr, setPayErr] = useState('')
  const [payDone, setPayDone] = useState(false)
  const [linkedInPostMsg, setLinkedInPostMsg] = useState('')
  const certRef = useRef<HTMLDivElement | null>(null)

  function handlePrintCertificate() {
    if (user?.id === cert.student_id) {
      trackCertAction.mutate({ certificateId: cert.id, action: 'print' })
    }
    const node = certRef.current
    if (!node) {
      window.print()
      return
    }
    const existing = document.getElementById('cert-print-root')
    if (existing) existing.remove()

    const container = document.createElement('div')
    container.id = 'cert-print-root'
    container.appendChild(node.cloneNode(true))
    document.body.appendChild(container)
    document.body.classList.add('printing-single-cert')

    const cleanup = () => {
      document.body.classList.remove('printing-single-cert')
      container.remove()
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    window.print()
  }
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      const list = JSON.parse(localStorage.getItem('ept_dismissed_certs') || '[]') as string[]
      return list.includes(cert.id)
    } catch {
      return false
    }
  })

  function handleDismiss() {
    setDismissed(true)
    try {
      const list = JSON.parse(localStorage.getItem('ept_dismissed_certs') || '[]') as string[]
      if (!list.includes(cert.id)) {
        localStorage.setItem('ept_dismissed_certs', JSON.stringify([...list, cert.id]))
      }
    } catch {
      // ignore storage errors
    }
  }

  if (dismissed && !ignoreDismiss && cert.status !== 'issued') return null

  const verifyUrl = `${window.location.origin}/verify/${cert.cert_code}`

  async function handlePayFee(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (!receiptFile) {
      setPayErr('يرجى إرفاق صورة إيصال التحويل')
      return
    }
    setPayErr('')
    try {
      await submitFee.mutateAsync({
        certificateId: cert.id,
        studentId: user.id,
        amountEgp: cert.fee_egp,
        method,
        senderNumber,
        transferredAt: fromDateTimeLocal(transferredAt),
        receiptFile,
        note,
      })
      setPayDone(true)
      setPayOpen(false)
      setReceiptFile(null)
    } catch (err) {
      setPayErr(getErrorMessage(err, 'تعذر إرسال إيصال السداد'))
    }
  }

  if (cert.status === 'pending_fee') {
    return (
      <>
        <div className="relative space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950">
          {showActions && (
            <button
              type="button"
              aria-label="إغلاق الإشعار"
              title="إغلاق هذا الإشعار"
              onClick={handleDismiss}
              className="absolute top-3 left-3 rounded-lg p-1 text-amber-700 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-5 w-5 text-amber-700" />
            <span>الشهادة محجوبة بسبب وجود رسوم غير مسددة</span>
          </div>
          <p className="text-sm">
            الشهادة: <strong>{cert.title_ar}</strong>
          </p>
          <p className="text-sm">
            الرسوم المطلوبة: <strong>{formatEgp(cert.fee_egp)}</strong>
          </p>
          {payDone ? (
            <p className="rounded-xl bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-900">
              تم إرسال إيصال السداد بنجاح! طلبك قيد مراجعة الإدارة الآن.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {showActions && user?.id === cert.student_id && (
                <Button size="sm" variant="gold" onClick={() => setPayOpen(true)}>
                  <CreditCard className="h-4 w-4" />
                  سداد رسوم الشهادة ورفع الإيصال
                </Button>
              )}
              <span className="text-xs text-amber-800">
                بعد مراجعة الإيصال واعتماده من الإدارة ستظهر شهادتك ورمز التحقق QR فوراً.
              </span>
            </div>
          )}
        </div>

        {payOpen && (
          <div
            onClick={() => setPayOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl shadow-2xl"
            >
              <Card className="space-y-4 border-gold-300 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-navy-900">سداد رسوم الشهادة</h3>
                    <p className="text-xs text-navy-600">
                      {cert.title_ar} — المطلوب: <strong>{formatEgp(cert.fee_egp)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPayOpen(false)}
                    className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-1 rounded-xl bg-navy-50 p-3 text-xs text-navy-800">
                  <p className="font-bold text-navy-900">بيانات التحويل:</p>
                  {bank?.vodafone_cash && (
                    <p>
                      فودافون كاش: <strong dir="ltr">{bank.vodafone_cash}</strong>
                    </p>
                  )}
                  {bank?.instapay && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span>إنستاباي:</span>
                      {extractInstaPayUrl(bank.instapay) ? (
                        <a
                          href={extractInstaPayUrl(bank.instapay)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#6D28D9] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
                        >
                          الدفع عبر تطبيق InstaPay ↗
                        </a>
                      ) : (
                        <strong dir="ltr">{bank.instapay}</strong>
                      )}
                    </div>
                  )}
                  {bank?.bank_name && (
                    <p>
                      البنك: {bank.bank_name} — {bank.account_number}
                    </p>
                  )}
                </div>

                <form onSubmit={handlePayFee} className="space-y-3">
                  <Select
                    label="طريقة الدفع"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    options={Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label }))}
                  />
                  <Input
                    label="الرقم المحول منه"
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    dir="ltr"
                  />
                  <Input
                    label="تاريخ ووقت التحويل"
                    type="datetime-local"
                    value={transferredAt}
                    onChange={(e) => setTransferredAt(e.target.value)}
                    dir="ltr"
                  />
                  <FileInput
                    label="صورة إيصال التحويل"
                    required
                    accept="image/*,application/pdf"
                    file={receiptFile}
                    onChange={setReceiptFile}
                  />
                  <Textarea label="ملاحظة (اختياري)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                  {payErr && <p className="text-xs text-rose-600">{payErr}</p>}
                  <Button type="submit" variant="gold" className="w-full" loading={submitFee.isPending}>
                    إرسال الإيصال للاعتماد
                  </Button>
                </form>
              </Card>
            </div>
          </div>
        )}
      </>
    )
  }

  if (cert.status !== 'issued') {
    const isBlocked = cert.status === 'rejected'
    return (
      <div
        className={`relative space-y-2 rounded-2xl border p-6 ${
          isBlocked ? 'border-rose-200 bg-rose-50 text-rose-950' : 'border-navy-200 bg-white'
        }`}
      >
        {showActions && (
          <button
            type="button"
            aria-label="إغلاق الإشعار"
            title="إغلاق"
            onClick={handleDismiss}
            className="absolute top-3 left-3 rounded-lg p-1 text-navy-400 hover:bg-navy-50 hover:text-navy-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <p className="font-bold">{cert.title_ar}</p>
        <p className={`text-xs font-semibold ${isBlocked ? 'text-rose-700' : 'text-navy-500'}`}>
          الحالة:{' '}
          {cert.status === 'pending_review'
            ? 'تم رفع الإيصال — قيد مراجعة الإدارة'
            : 'الشهادة محجوبة من الإدارة'}
        </p>
        {isBlocked && cert.block_reason && (
          <p className="rounded-xl border border-rose-200 bg-white/80 px-3 py-2 text-xs text-rose-900">
            <strong>السبب:</strong> {cert.block_reason}
          </p>
        )}
      </div>
    )
  }

  const snapshot =
    cert.template_snapshot && typeof cert.template_snapshot === 'object'
      ? (cert.template_snapshot as Partial<CertificateTemplate>)
      : null

  const matchedTemplate =
    overrideTemplate ??
    snapshot ??
    templates.find((t) => t.id === cert.template_id) ??
    templates.find((t) => t.is_default) ??
    null
  const bgImgUrl =
    overrideBgUrl ?? (matchedTemplate?.bg_image_path ? publicMediaUrl(matchedTemplate.bg_image_path) : null)
  const layout = parseCertLayout(matchedTemplate?.layout)
  const hoursLabel = formatTrainingHoursText(cert.training_hours, layout.trainingHours.templateText)
  const bgColor = matchedTemplate?.bg_color || cert.template_bg_color || '#0B2C71'
  const accentColor = matchedTemplate?.accent_color || cert.template_accent_color || '#F6BC33'

  const issuedDate = cert.issued_at ? new Date(cert.issued_at) : new Date()
  const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
    cert.title_ar,
  )}&organizationName=${encodeURIComponent('EPT Academy')}&organizationId=146195376&issueYear=${issuedDate.getFullYear()}&issueMonth=${
    issuedDate.getMonth() + 1
  }&certId=${encodeURIComponent(cert.cert_code)}&certUrl=${encodeURIComponent(verifyUrl)}`

  const linkedInPostText = [
    `سعيد جداً بحصولي على شهادة معتمدة في "${cert.title_ar}" من أكاديمية EPT! 🎓✨`,
    `كل الشكر والتقدير لـ @EPT Academy على الدعم والتدريب العملي.`,
    `📄 رابط التحقق من الشهادة: ${verifyUrl}`,
    `✅ كود التحقق: ${cert.cert_code}`,
    `#EPT_Academy #شهادة_معتمدة #تطوير_المهارات`,
  ].join('\n\n')
  const linkedInPostUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(linkedInPostText)}`

  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(verifyUrl)}`
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `حصلت على شهادة "${cert.title_ar}" من أكاديمية EPT! يمكنك التحقق منها عبر الرابط:\n${verifyUrl}`,
  )}`
  const emailUrl = `mailto:?subject=${encodeURIComponent(
    `شهادة معتمدة من أكاديمية EPT: ${cert.title_ar}`,
  )}&body=${encodeURIComponent(
    `مرحباً ${cert.holder_name}،\n\nتهانينا! تم إصدار شهادتك المعتمدة من أكاديمية EPT:\nالشهادة: ${cert.title_ar}\nكود التحقق: ${cert.cert_code}\n\nيمكنك عرض الشهادة وتحميلها PDF أو التحقق منها عبر الرابط التالي:\n${verifyUrl}`,
  )}`

  return (
    <div className="space-y-4">
      {bgImgUrl ? (
        <div
          ref={certRef}
          className="relative aspect-[1.414/1] w-full overflow-hidden rounded-3xl border-4 shadow-lift print:rounded-none print:border-0 print:shadow-none"
          style={{ borderColor: accentColor, backgroundColor: bgColor, containerType: 'inline-size' }}
        >
          <img src={bgImgUrl} alt={cert.title_ar} className="h-full w-full object-cover" />
          {layout.holderName.visible && (() => {
            const nameFactor = cert.holder_name.length > 28 ? 0.78 : cert.holder_name.length > 20 ? 0.88 : 1
            return (
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center font-bold whitespace-nowrap max-w-[68%] truncate"
                style={{
                  left: `${layout.holderName.x}%`,
                  top: `${layout.holderName.y}%`,
                  fontSize: `${((layout.holderName.size * nameFactor) / 720) * 100}cqw`,
                  color: layout.holderName.color,
                  lineHeight: 1.15,
                }}
              >
                {cert.holder_name}
              </div>
            )
          })()}
          {layout.titleAr.visible && (() => {
            const titleLen = cert.title_ar.length
            const titleFactor = titleLen > 44 ? 0.58 : titleLen > 32 ? 0.7 : titleLen > 22 ? 0.84 : 1
            return (
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center font-bold max-w-[66%] whitespace-nowrap truncate"
                style={{
                  left: `${layout.titleAr.x}%`,
                  top: `${layout.titleAr.y}%`,
                  fontSize: `${((layout.titleAr.size * titleFactor) / 720) * 100}cqw`,
                  color: layout.titleAr.color,
                  lineHeight: 1.15,
                }}
              >
                {cert.title_ar}
              </div>
            )
          })()}
          {layout.trainingHours.visible && hoursLabel && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center font-semibold whitespace-nowrap max-w-[75%] truncate"
              style={{
                left: `${layout.trainingHours.x}%`,
                top: `${layout.trainingHours.y}%`,
                fontSize: `${(layout.trainingHours.size / 720) * 100}cqw`,
                color: layout.trainingHours.color,
                lineHeight: 1.2,
              }}
            >
              {hoursLabel}
            </div>
          )}
          {layout.issuedAt.visible && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center font-semibold whitespace-nowrap"
              style={{
                left: `${layout.issuedAt.x}%`,
                top: `${layout.issuedAt.y}%`,
                fontSize: `${(layout.issuedAt.size / 720) * 100}cqw`,
                color: layout.issuedAt.color,
              }}
            >
              {formatDateAr(cert.issued_at)}
            </div>
          )}
          {layout.certCode.visible && (
            <div
              dir="ltr"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center font-bold whitespace-nowrap"
              style={{
                left: `${layout.certCode.x}%`,
                top: `${layout.certCode.y}%`,
                fontSize: `${(layout.certCode.size / 720) * 100}cqw`,
                color: layout.certCode.color,
              }}
            >
              {cert.cert_code}
            </div>
          )}
          {layout.qr.visible && (
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white shadow"
              style={{
                left: `${layout.qr.x}%`,
                top: `${layout.qr.y}%`,
                width: `${(layout.qr.size / 720) * 100}cqw`,
                height: `${(layout.qr.size / 720) * 100}cqw`,
                padding: '0.8cqw',
              }}
            >
              <QRCodeSVG
                value={verifyUrl}
                size={256}
                style={{ width: '100%', height: '100%', display: 'block' }}
              />
            </div>
          )}
          {layout.freeBadge.visible && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 font-extrabold tracking-widest uppercase shadow-md whitespace-nowrap"
              style={{
                left: `${layout.freeBadge.x}%`,
                top: `${layout.freeBadge.y}%`,
                fontSize: `${(layout.freeBadge.size / 720) * 100}cqw`,
                color: layout.freeBadge.color,
                borderColor: layout.freeBadge.color,
                backgroundColor: 'rgba(11, 24, 54, 0.72)',
                padding: '0.45cqw 1.6cqw',
                lineHeight: 1.2,
              }}
            >
              {layout.freeBadge.text || 'FREE'}
            </div>
          )}
        </div>
      ) : (
        <div
          ref={certRef}
          className="relative overflow-hidden rounded-3xl border-4 p-6 text-white shadow-lift print:shadow-none sm:p-8"
          style={{ backgroundColor: bgColor, borderColor: accentColor }}
        >
          {layout.freeBadge.visible && (
            <div
              className="pointer-events-none absolute top-4 left-4 rounded-full border-2 px-3.5 py-1 text-xs font-extrabold tracking-widest uppercase shadow-sm"
              style={{
                color: layout.freeBadge.color,
                borderColor: layout.freeBadge.color,
                backgroundColor: 'rgba(11, 24, 54, 0.72)',
              }}
            >
              {layout.freeBadge.text || 'FREE'}
            </div>
          )}
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Award className="h-6 w-6" style={{ color: accentColor }} />
                <span className="text-xs font-bold tracking-wider uppercase" style={{ color: accentColor }}>
                  EPT ACADEMY CERTIFICATE
                </span>
              </div>
              <p className="text-xs text-white/80">تُمنح هذه الشهادة المعتمدة إلى:</p>
              {layout.holderName.visible && (
                <h3 className="text-2xl font-bold sm:text-3xl">{cert.holder_name}</h3>
              )}
              <p className="text-sm text-white/90">لاجتيازه بنجاح برنامج / اختبار:</p>
              {layout.titleAr.visible && (
                <p className="text-lg font-bold" style={{ color: accentColor }}>
                  {cert.title_ar}
                </p>
              )}
              {layout.trainingHours.visible && hoursLabel && (
                <div
                  className="inline-flex w-fit items-center rounded-full bg-white/10 px-3 py-1 text-xs font-bold ring-1 ring-white/20"
                  style={{ color: accentColor }}
                >
                  {hoursLabel}
                </div>
              )}
              <div className="flex flex-wrap gap-4 pt-2 text-xs text-white/75">
                {layout.certCode.visible && (
                  <span>
                    رقم الشهادة: <strong dir="ltr">{cert.cert_code}</strong>
                  </span>
                )}
                {layout.issuedAt.visible && <span>التاريخ: {formatDateAr(cert.issued_at)}</span>}
                <span>الجهة: {cert.provider_name}</span>
              </div>
              {cert.rights_text && <p className="pt-1 text-[11px] text-white/60">{cert.rights_text}</p>}
            </div>

            {layout.qr.visible && (
              <div className="flex shrink-0 flex-col items-center gap-2 self-start rounded-2xl !bg-white p-3 !text-navy-950 sm:self-center">
                <QRCodeSVG value={verifyUrl} size={110} />
                {layout.certCode.visible && (
                  <span className="text-[10px] font-bold" dir="ltr">
                    {cert.cert_code}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showActions && (
        <div className="space-y-2 print:hidden">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="primary" onClick={handlePrintCertificate}>
            <Download className="h-4 w-4" />
            تحميل PDF / طباعة
          </Button>
          <a
            href={linkedInUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (user?.id === cert.student_id) {
                trackCertAction.mutate({ certificateId: cert.id, action: 'share', platform: 'linkedin' })
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A66C2] px-3 text-xs font-semibold text-white hover:opacity-90"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            إضافة إلى LinkedIn
          </a>
          <button
            type="button"
            onClick={() => {
              if (user?.id === cert.student_id) {
                trackCertAction.mutate({ certificateId: cert.id, action: 'share', platform: 'linkedin' })
              }
              window.open(linkedInPostUrl, '_blank', 'noopener,noreferrer')
              if (navigator.clipboard?.writeText) {
                void navigator.clipboard
                  .writeText(linkedInPostText)
                  .then(() => {
                    setLinkedInPostMsg('تم نسخ نص البوست بالمنشن لـ EPT Academy ✓ الصقه في LinkedIn وأرفق الشهادة!')
                    window.setTimeout(() => setLinkedInPostMsg(''), 5000)
                  })
                  .catch(() => {})
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0A66C2] bg-white px-3 text-xs font-semibold text-[#0A66C2] hover:bg-sky-50"
          >
            <Share2 className="h-3.5 w-3.5" />
            بوست LinkedIn + منشن EPT
          </button>
          <button
            type="button"
            onClick={() => {
              if (user?.id === cert.student_id) {
                trackCertAction.mutate({ certificateId: cert.id, action: 'share', platform: 'whatsapp' })
              }
              window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Share2 className="h-3.5 w-3.5" />
            مشاركة واتساب
          </button>
          <button
            type="button"
            onClick={() => {
              if (user?.id === cert.student_id) {
                trackCertAction.mutate({ certificateId: cert.id, action: 'share', platform: 'facebook' })
              }
              window.open(facebookUrl, '_blank', 'noopener,noreferrer')
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1877F2] px-3 text-xs font-semibold text-white hover:opacity-90"
          >
            <Share2 className="h-3.5 w-3.5" />
            مشاركة فيسبوك
          </button>
          <a
            href={emailUrl}
            onClick={() => {
              if (user?.id === cert.student_id) {
                trackCertAction.mutate({ certificateId: cert.id, action: 'share', platform: 'email' })
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-800 px-3 text-xs font-semibold text-white hover:bg-navy-700"
          >
            <Mail className="h-3.5 w-3.5" />
            إرسال للإيميل
          </a>
        </div>
        {linkedInPostMsg && (
          <p className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900">
            {linkedInPostMsg}
          </p>
        )}
        </div>
      )}
    </div>
  )
}
