import { useState } from 'react'
import { Award, Bell, BookOpen, Clock, Copy, Gift, MessageCircle } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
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
        <CollapsibleSection
          title="شهاداتي ورسوم الشهادات"
          subtitle="اضغط لعرض شهاداتك المعتمدة، التحميل والطباعة، أو متابعة رسوم الشهادات"
          icon={<Award className="h-5 w-5" />}
          badge={myCerts.length}
          defaultOpen={false}
        >
          <div className="space-y-4">
            <div className="flex justify-end">
              <ButtonLink to="/certificates" size="sm" variant="outline">
                صفحة الامتحانات والشهادات
              </ButtonLink>
            </div>
            <div className="space-y-4">
              {myCerts.map((cert) => (
                <CertificateCard key={cert.id} cert={cert} />
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection
        title="دوراتي وطلبات التسجيل"
        subtitle="اضغط لعرض دوراتك المسجلة، حالة طلبات التسجيل، وحالة سداد الرسوم"
        icon={<BookOpen className="h-5 w-5" />}
        badge={enrollments.length}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <div className="flex justify-end">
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
          {enrollments.map((item) => {
            const coursePrice = item.courses?.price_egp ?? 0
            const paySum = coursePaymentSummary(
              myPayments,
              item.course_id,
              coursePrice,
              item.discount_egp ?? 0,
            )
            const promoParam =
              item.promo_code && !paySum.hasAppliedPaymentDiscount
                ? `&promo=${encodeURIComponent(item.promo_code)}`
                : ''
            const isFullPending =
              coursePrice > 0 &&
              paySum.remaining > 0 &&
              paySum.hasPending &&
              paySum.remainingAfterPending <= 0
            const isPartialPending =
              coursePrice > 0 &&
              paySum.remaining > 0 &&
              paySum.hasPending &&
              paySum.remainingAfterPending > 0
            const hasBalance = coursePrice > 0 && paySum.remaining > 0

            return (
            <Card key={item.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-bold text-navy-950">{item.courses?.title_ar ?? 'دورة'}</h2>
                <StatusBadge status={item.status} />
              </div>
              <div className="space-y-1 text-sm text-navy-600">
                <div className="flex flex-wrap items-center gap-2">
                  <p>السعر: {formatEgp(paySum.netCoursePrice)}</p>
                  {paySum.effectiveDiscountWithPending > 0 && (
                    <span className="text-xs text-navy-400 line-through">{formatEgp(coursePrice)}</span>
                  )}
                  {item.promo_code && (
                    <Pill tone="approved">كود: {item.promo_code}</Pill>
                  )}
                </div>
                <p>تاريخ الطلب: {formatDateAr(item.requested_at)}</p>
                {item.decision_reason && <p className="text-rose-600">سبب القرار: {item.decision_reason}</p>}
              </div>
              {item.status === 'pending' && (
                <div className="space-y-2 pt-2">
                  {coursePrice > 0 && paySum.hasPending && (
                    <div className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                      <div className="flex items-center gap-1.5 font-bold text-amber-800">
                        <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                        <span>
                          تم إرسال إيصال السداد ({formatEgp(paySum.pendingCash)}) — جاري مراجعته من الإدارة في انتظار تأكيد تسديد الرسوم
                        </span>
                      </div>
                      <div className="pt-1">
                        <ButtonLink to="/student/payments" size="sm" variant="outline">
                          متابعة حالة الدفع
                        </ButtonLink>
                      </div>
                    </div>
                  )}
                  {coursePrice > 0 && !paySum.hasPending && paySum.remaining > 0 && (
                    <div className="space-y-2 rounded-xl border border-navy-200 bg-navy-50/70 p-3 text-xs text-navy-900">
                      <p className="font-bold">
                        مطلوب تسديد {formatEgp(paySum.remaining)} لتأكيد الاشتراك
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <ButtonLink
                          to={`/student/pay?courseId=${item.course_id}&amount=${paySum.remaining}${promoParam}`}
                          size="sm"
                          variant="gold"
                        >
                          سداد الرسوم ({formatEgp(paySum.remaining)})
                        </ButtonLink>
                        {paySum.remaining > 200 && (
                          <ButtonLink
                            to={`/student/pay?courseId=${item.course_id}&amount=200${promoParam}`}
                            size="sm"
                            variant="outline"
                          >
                            دفع ديبوزيت (200 ج.م)
                          </ButtonLink>
                        )}
                      </div>
                    </div>
                  )}
                  <div>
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
                </div>
              )}
              {item.status === 'approved' && (
                <div className="space-y-2 pt-2">
                  {(coursePrice === 0 || !hasBalance) && (
                    <div className="space-y-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                      <p className="font-bold text-emerald-800">
                        {coursePrice === 0
                          ? 'مفعّل — الدورة مجانية بالكامل ✓'
                          : 'تم سداد الرسوم بالكامل ✓'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <ButtonLink to="/certificates" size="sm" variant="gold">
                          دخول الامتحان والشهادة
                        </ButtonLink>
                        <ButtonLink to={`/courses/${item.course_id}`} size="sm" variant="outline">
                          صفحة الدورة
                        </ButtonLink>
                        <ButtonLink to="/rooms" size="sm" variant="outline">
                          غرف المحاضرات
                        </ButtonLink>
                      </div>
                    </div>
                  )}

                  {isFullPending && (
                    <div className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                      <div className="flex items-center gap-1.5 font-bold text-amber-800">
                        <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                        <span>تم إرسال إيصال السداد — جاري مراجعته من الإدارة في انتظار تأكيد تسديد الرسوم</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        {paySum.paidCash > 0
                          ? `تم اعتماد ${formatEgp(paySum.paidCash)} • وإيصال بمبلغ ${formatEgp(paySum.pendingCash)} قيد المراجعة الآن.`
                          : `المبلغ المرسل: ${formatEgp(paySum.pendingCash)}${paySum.pendingDiscount > 0 ? ` (+ خصم ${formatEgp(paySum.pendingDiscount)})` : ''} — سيُفتح الامتحان والشهادة تلقائياً فور تأكيد الإدارة.`}
                      </p>
                    </div>
                  )}

                  {isPartialPending && (
                    <div className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                      <div className="flex items-center gap-1.5 font-bold text-amber-800">
                        <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                        <span>
                          تم اعتماد {formatEgp(paySum.paidCash)} • إيصال قيد مراجعة الإدارة بمبلغ {formatEgp(paySum.pendingCash)} • متبقي عليك {formatEgp(paySum.remainingAfterPending)}
                        </span>
                      </div>
                    </div>
                  )}

                  {hasBalance && !paySum.hasPending && (
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-amber-700">
                        تم سداد {formatEgp(paySum.paidCash)} — متبقي عليك {formatEgp(paySum.remaining)} لفتح الامتحان والشهادة
                      </p>
                      {paySum.latestRejected && (
                        <p className="text-[11px] font-semibold text-rose-600">
                          تم رفض آخر إيصال مرسل
                          {paySum.latestRejected.decision_reason ? ` (${paySum.latestRejected.decision_reason})` : ''} — يمكنك إرسال إيصال جديد.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {isFullPending && (
                      <ButtonLink to="/student/payments" size="sm" variant="outline">
                        متابعة حالة الإيصال
                      </ButtonLink>
                    )}
                    {isPartialPending && (
                      <>
                        <ButtonLink
                          to={`/student/pay?courseId=${item.course_id}&amount=${paySum.remainingAfterPending}${promoParam}`}
                          size="sm"
                          variant="gold"
                        >
                          سداد المتبقي ({formatEgp(paySum.remainingAfterPending)})
                        </ButtonLink>
                        <ButtonLink to="/student/payments" size="sm" variant="outline">
                          متابعة الإيصال
                        </ButtonLink>
                      </>
                    )}
                    {hasBalance && !paySum.hasPending && (
                      <ButtonLink
                        to={`/student/pay?courseId=${item.course_id}&amount=${paySum.remaining}${promoParam}`}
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
              )}
            </Card>
            )
          })}
        </div>
      )}
        </div>
      </CollapsibleSection>
    </div>
  )
}
