import { useState } from 'react'
import { Award, Bell, Copy, Gift, MessageCircle } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/features/auth/useAuth'
import { useCancelEnrollment, useMyEnrollments } from '@/features/enrollments/useEnrollments'
import { deduplicateStudentCerts, useMyCertificates } from '@/features/exams/useExams'
import { useMyNotices } from '@/features/notices/useNotices'
import { coursePaymentSummary, useMyPayments } from '@/features/payments/usePayments'
import { formatDateAr, formatEgp, safeUrl } from '@/lib/utils'

export function StudentCoursesPage() {
  const { user, profile } = useAuth()
  const { data: enrollments = [], isLoading } = useMyEnrollments(user?.id)
  const { data: myPayments = [] } = useMyPayments(user?.id)
  const cancelEnrollment = useCancelEnrollment()
  const { data: notices = [] } = useMyNotices(Boolean(user))
  const { data: rawMyCerts = [] } = useMyCertificates(user?.id)
  const myCerts = deduplicateStudentCerts(rawMyCerts)
  const [copied, setCopied] = useState(false)

  const refUrl = profile?.referral_code
    ? `${window.location.origin}/signup?ref=${profile.referral_code}`
    : ''

  function copyReferral() {
    if (!refUrl) return
    navigator.clipboard.writeText(refUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل دوراتك...</p>

  return (
    <div className="space-y-6">
      {/* Points & Referral Card */}
      {profile && (
        <Card tone="navy" className="pattern-grid-dark flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Pill tone="gold">
                <Gift className="h-3.5 w-3.5" />
                نقاطي: {profile.points} نقطة
              </Pill>
              {profile.referral_code && (
                <span className="text-xs text-navy-200" dir="ltr">
                  كود الدعوة: <strong className="text-gold-300">{profile.referral_code}</strong>
                </span>
              )}
            </div>
            <p className="text-xs text-navy-200">
              ادعُ زملاءك للتسجيل برابطك واحصلوا معاً على نقاط إضافية في الدوري!
            </p>
          </div>
          {refUrl && (
            <Button size="sm" variant="gold" onClick={copyReferral}>
              <Copy className="h-4 w-4" />
              {copied ? 'تم نسخ الرابط ✓' : 'نسخ رابط الدعوة'}
            </Button>
          )}
        </Card>
      )}

      {/* Targeted Notices / WhatsApp Groups */}
      {notices.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-gold-600" />
            <h2 className="text-base font-bold text-navy-900">رسائل وإشعارات الأكاديمية</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {notices.map((n) => {
              const wa = safeUrl(n.whatsapp_group_url)
              return (
                <Card key={n.id} tone="gold" className="space-y-2">
                  <h3 className="text-sm font-bold text-navy-950">{n.title_ar}</h3>
                  {n.body_ar && <p className="text-xs text-navy-800">{n.body_ar}</p>}
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      انضم لجروب الواتساب
                    </a>
                  )}
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {/* Student Certificates & Pending Fees */}
      {myCerts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-gold-600" />
              <h2 className="text-base font-bold text-navy-900">شهاداتي ورسوم الشهادات ({myCerts.length})</h2>
            </div>
            <ButtonLink to="/certificates" size="sm" variant="outline">
              صفحة الامتحانات والشهادات
            </ButtonLink>
          </div>
          <div className="space-y-4">
            {myCerts.map((cert) => (
              <CertificateCard key={cert.id} cert={cert} />
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">دوراتي وطلبات التسجيل</h1>
        <ButtonLink to="/courses" size="sm" variant="outline">
          تصفح الدورات
        </ButtonLink>
      </div>

      {enrollments.length === 0 ? (
        <EmptyState
          title="لم تسجل في أي دورة بعد"
          description="اختر دورة من قائمة الدورات وأرسل طلب تسجيل."
          action={<ButtonLink to="/courses">تصفح الدورات</ButtonLink>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {enrollments.map((item) => (
            <Card key={item.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-bold text-navy-950">{item.courses?.title_ar ?? 'دورة'}</h2>
                <StatusBadge status={item.status} />
              </div>
              <div className="space-y-1 text-sm text-navy-600">
                <p>السعر: {formatEgp(item.courses?.price_egp ?? 0)}</p>
                <p>تاريخ الطلب: {formatDateAr(item.requested_at)}</p>
                {item.decision_reason && <p className="text-rose-600">سبب القرار: {item.decision_reason}</p>}
              </div>
              {item.status === 'pending' && (
                <div className="pt-2">
                  <Button
                    size="sm"
                    variant="danger"
                    loading={cancelEnrollment.isPending}
                    onClick={() => {
                      if (window.confirm(`هل تريد إلغاء طلب التسجيل في "${item.courses?.title_ar ?? 'هذه الدورة'}"؟`)) {
                        cancelEnrollment.mutate(item.id)
                      }
                    }}
                  >
                    إلغاء الطلب
                  </Button>
                </div>
              )}
              {item.status === 'approved' && (() => {
                const coursePrice = item.courses?.price_egp ?? 0
                const paySum = coursePaymentSummary(myPayments, item.course_id, coursePrice)
                const hasBalance = coursePrice > 0 && paySum.remaining > 0
                return (
                <div className="space-y-2 pt-2">
                  {coursePrice > 0 && (
                    <p className={`text-xs font-bold ${hasBalance ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {hasBalance
                        ? `تم سداد ${formatEgp(paySum.paidCash)} — متبقي عليك ${formatEgp(paySum.remaining)} لفتح الامتحان والشهادة`
                        : 'تم سداد الرسوم بالكامل ✓'}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {hasBalance && (
                      <ButtonLink
                        to={`/student/pay?courseId=${item.course_id}&amount=${paySum.remaining}`}
                        size="sm"
                        variant="gold"
                      >
                        سداد المتبقي ({formatEgp(paySum.remaining)})
                      </ButtonLink>
                    )}
                    <a
                      href={`https://wa.me/201003164911?text=${encodeURIComponent(
                        `مرحباً إدارة أكاديمية EPT، أرغب في طلب إلغاء تسجيلي المعتمد في دورة: ${item.courses?.title_ar ?? ''} (الاسم: ${profile?.full_name ?? ''})`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      تواصل مع الأدمن للإلغاء
                    </a>
                  </div>
                  <p className="text-[11px] text-navy-500">
                    تم قبول هذا الطلب من الإدارة، ولا يمكن إلغاؤه إلا بعد موافقة الأدمن.
                  </p>
                </div>
                )
              })()}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
