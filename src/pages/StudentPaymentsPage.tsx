import { useLocation } from 'react-router-dom'
import { CheckCircle2, Clock, CreditCard, Tag, Wallet } from 'lucide-react'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useMyEnrollments } from '@/features/enrollments/useEnrollments'
import {
  coursePaymentSummary,
  paymentItemTitle,
  useMyPayments,
  type PaymentWithDetails,
} from '@/features/payments/usePayments'
import { paymentMethodLabels } from '@/lib/labels'
import { openReceipt } from '@/lib/storage'
import { formatDateAr, formatEgp } from '@/lib/utils'
import type { EnrollmentStatus } from '@/types/db'

interface CourseSummaryEntry {
  courseId: string
  title: string
  coursePrice: number
  enrollmentStatus: EnrollmentStatus | null
  promoCode: string | null
  enrollmentDiscountEgp: number
}

export function StudentPaymentsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const justSubmitted = Boolean((location.state as { justSubmitted?: boolean } | null)?.justSubmitted)
  const { data: payments = [], isLoading: loadingPayments } = useMyPayments(user?.id)
  const { data: enrollments = [], isLoading: loadingEnrollments } = useMyEnrollments(user?.id)
  const hasPending = payments.some((p) => p.status === 'pending')

  if (loadingPayments || loadingEnrollments) {
    return <p className="text-sm text-navy-500">جاري تحميل المدفوعات...</p>
  }

  const activeEnrollments = enrollments.filter((e) => e.status === 'pending' || e.status === 'approved')
  const seenCourseIds = new Set<string>()
  const courseSummaries: CourseSummaryEntry[] = []

  for (const enr of activeEnrollments) {
    if (!enr.course_id || seenCourseIds.has(enr.course_id)) continue
    seenCourseIds.add(enr.course_id)
    courseSummaries.push({
      courseId: enr.course_id,
      title: enr.courses?.title_ar ?? 'دورة تدريبية',
      coursePrice: Number(enr.courses?.price_egp ?? 0),
      enrollmentStatus: enr.status,
      promoCode: enr.promo_code ?? null,
      enrollmentDiscountEgp: Number(enr.discount_egp ?? 0),
    })
  }

  // Include any course that already has a pending/approved payment even without an enrollment row yet
  for (const py of payments) {
    if (
      py.purpose === 'course' &&
      py.course_id &&
      (py.status === 'pending' || py.status === 'approved') &&
      !seenCourseIds.has(py.course_id)
    ) {
      seenCourseIds.add(py.course_id)
      courseSummaries.push({
        courseId: py.course_id,
        title: py.courses?.title_ar ?? 'دورة تدريبية',
        coursePrice: Number(py.courses?.price_egp ?? 0),
        enrollmentStatus: null,
        promoCode: null,
        enrollmentDiscountEgp: 0,
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">مدفوعاتي</h1>
        <ButtonLink to="/student/pay" size="sm" variant="gold">
          إرسال إيصال جديد
        </ButtonLink>
      </div>

      {(justSubmitted || hasPending) && (
        <div className="space-y-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 text-emerald-950 shadow-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>تم استلام إيصال الدفع بنجاح — انتظر، جاري مراجعة البيانات ✓</span>
          </div>
          <p className="text-xs leading-relaxed sm:text-sm">
            سيتم مراجعة الإيصال واعتماده من الإدارة قريباً؛ وبعد الاعتماد مباشرة ستجد الكورس أو الورشة مفعّلة في حسابك ضمن قسم{' '}
            <strong>«دوراتي»</strong>، كما سيتم إضافتك في <strong>غرفة المحاضرات</strong> الخاصة بالمجموعة والتي يُرسل عليها رابط الميتينج عند بدء الشرح مع المدرب.
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/student/courses" size="sm" variant="primary">
              دوراتي
            </ButtonLink>
            <ButtonLink to="/rooms" size="sm" variant="outline">
              غرف المحاضرات
            </ButtonLink>
          </div>
        </div>
      )}

      {/* Section 1: Course fee & payment status overview */}
      {courseSummaries.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-navy-800" />
            <h2 className="text-lg font-extrabold text-navy-950">حالة الرسوم والمبالغ المستحقة لدوراتي</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {courseSummaries.map((entry) => {
              const paySum = coursePaymentSummary(
                payments,
                entry.courseId,
                entry.coursePrice,
                entry.enrollmentDiscountEgp,
              )
              const promoParam =
                entry.promoCode && !paySum.hasAppliedPaymentDiscount
                  ? `&promo=${encodeURIComponent(entry.promoCode)}`
                  : ''
              const isFullyPaid = entry.coursePrice === 0 || paySum.remaining <= 0
              const isFullPending =
                !isFullyPaid && paySum.hasPending && paySum.remainingAfterPending <= 0
              const isPartialPending =
                !isFullyPaid && paySum.hasPending && paySum.remainingAfterPending > 0
              const isPartialApproved =
                !isFullyPaid && !paySum.hasPending && paySum.paidCash > 0 && paySum.remaining > 0
              const isUnpaid =
                !isFullyPaid && !paySum.hasPending && paySum.paidCash === 0 && paySum.remaining > 0

              return (
                <Card key={entry.courseId} className="flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-extrabold text-navy-950 leading-snug">
                        {entry.title}
                      </h3>
                      {entry.enrollmentStatus ? (
                        <StatusBadge status={entry.enrollmentStatus} />
                      ) : (
                        <Pill tone="pending">بانتظار تفعيل الاشتراك</Pill>
                      )}
                    </div>

                    {/* Net fee & discount line */}
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-navy-950">
                        المطلوب: {formatEgp(paySum.netCoursePrice)}
                      </span>
                      {paySum.effectiveDiscountWithPending > 0 && (
                        <>
                          <span className="text-xs text-navy-400 line-through">
                            {formatEgp(entry.coursePrice)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            <Tag className="h-3 w-3" />
                            خصم كود {entry.promoCode || 'الدعوة'}: -{formatEgp(paySum.effectiveDiscountWithPending)}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Compact financial ledger */}
                    {entry.coursePrice > 0 && (
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                        <span className="rounded-lg bg-navy-100 px-2.5 py-1 text-navy-800">
                          المطلوب: {formatEgp(paySum.netCoursePrice)}
                        </span>
                        <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800">
                          تم اعتماده: {formatEgp(paySum.paidCash)}
                        </span>
                        {paySum.pendingCash > 0 && (
                          <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900">
                            قيد المراجعة: {formatEgp(paySum.pendingCash)}
                          </span>
                        )}
                        <span
                          className={`rounded-lg px-2.5 py-1 ${
                            paySum.remainingAfterPending > 0
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          المتبقي: {formatEgp(paySum.hasPending ? paySum.remainingAfterPending : paySum.remaining)}
                        </span>
                      </div>
                    )}

                    {/* State 1: Fully paid */}
                    {isFullyPaid && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>
                          {entry.coursePrice === 0
                            ? 'هذه الدورة مجانية بالكامل ✓'
                            : `تم سداد واعتماد الرسوم بالكامل (${formatEgp(paySum.paidCash)}) ✓`}
                        </span>
                      </div>
                    )}

                    {/* State 2: Full / remaining payment pending review */}
                    {isFullPending && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span className="leading-relaxed">
                          {paySum.paidCash > 0
                            ? `تم اعتماد سداد ${formatEgp(paySum.paidCash)} — وجاري مراجعة واعتماد دفعة المتبقي (${formatEgp(paySum.pendingCash)}) من الإدارة.`
                            : `تم إرسال إيصال الدفع (${formatEgp(paySum.pendingCash)}) — جاري المراجعة واعتماد الدفعة من الإدارة.`}
                        </span>
                      </div>
                    )}

                    {/* State 3: Partial payment pending review */}
                    {isPartialPending && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span className="leading-relaxed">
                          جاري مراجعة واعتماد دفعة بمبلغ {formatEgp(paySum.pendingCash)} من الإدارة
                          {paySum.paidCash > 0 ? ` (بجانب ${formatEgp(paySum.paidCash)} تم اعتمادها سابقاً)` : ''}
                          {' '}— ويتبقى عليك بعدها {formatEgp(paySum.remainingAfterPending)}.
                        </span>
                      </div>
                    )}

                    {/* State 4: Partially approved, balance remaining */}
                    {isPartialApproved && (
                      <div className="rounded-xl border border-gold-300 bg-gold-50 p-3 text-xs font-bold text-navy-950">
                        تم اعتماد سداد {formatEgp(paySum.paidCash)} — وباقي عليك {formatEgp(paySum.remaining)}.
                      </div>
                    )}

                    {/* State 5: Enrolled, nothing paid yet */}
                    {isUnpaid && (
                      <div className="flex items-start gap-2 rounded-xl border border-navy-200 bg-navy-50/70 p-3 text-xs font-bold text-navy-900">
                        <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                        <span className="leading-relaxed">
                          أنت مشترك حالياً في هذه الدورة — مطلوب منك تسديد {formatEgp(paySum.remaining)}.
                        </span>
                      </div>
                    )}

                    {!paySum.hasPending && paySum.latestRejected && (
                      <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                        تم رفض آخر إيصال مرسل
                        {paySum.latestRejected.decision_reason
                          ? ` (${paySum.latestRejected.decision_reason})`
                          : ''}
                        {' '}— يمكنك إرسال إيصال جديد.
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  {isFullyPaid && (
                    <div className="flex flex-wrap gap-2">
                      <ButtonLink to="/certificates" size="sm" variant="gold">
                        دخول الامتحان والشهادة
                      </ButtonLink>
                      <ButtonLink to={`/courses/${entry.courseId}`} size="sm" variant="outline">
                        صفحة الدورة
                      </ButtonLink>
                      <ButtonLink to="/rooms" size="sm" variant="outline">
                        غرف المحاضرات
                      </ButtonLink>
                    </div>
                  )}
                  {(isPartialPending || isPartialApproved || isUnpaid) && (
                    <div className="flex flex-wrap gap-2">
                      {isPartialPending && (
                        <ButtonLink
                          to={`/student/pay?courseId=${entry.courseId}&amount=${paySum.remainingAfterPending}`}
                          size="sm"
                          variant="gold"
                        >
                          سداد المتبقي ({formatEgp(paySum.remainingAfterPending)})
                        </ButtonLink>
                      )}
                      {isPartialApproved && (
                        <ButtonLink
                          to={`/student/pay?courseId=${entry.courseId}&amount=${paySum.remaining}${promoParam}`}
                          size="sm"
                          variant="gold"
                        >
                          سداد المتبقي ({formatEgp(paySum.remaining)})
                        </ButtonLink>
                      )}
                      {isUnpaid && (
                        <>
                          <ButtonLink
                            to={`/student/pay?courseId=${entry.courseId}&amount=${paySum.remaining}${promoParam}`}
                            size="sm"
                            variant="gold"
                          >
                            سداد الرسوم ({formatEgp(paySum.remaining)})
                          </ButtonLink>
                          {paySum.remaining > 200 && (
                            <ButtonLink
                              to={`/student/pay?courseId=${entry.courseId}&amount=200${promoParam}`}
                              size="sm"
                              variant="outline"
                              className="border-gold-400 text-gold-700 hover:bg-gold-50"
                            >
                              دفع ديبوزيت حجز (200 ج.م)
                            </ButtonLink>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {/* Section 2: Submitted receipts log */}
      <section className="space-y-3">
        {(courseSummaries.length > 0 || payments.length > 0) && (
          <h2 className="text-lg font-extrabold text-navy-950">سجل الإيصالات المرسلة</h2>
        )}

        {payments.length === 0 ? (
          courseSummaries.length > 0 ? (
            <div className="rounded-2xl border border-dashed border-navy-200 bg-navy-50/40 p-5 text-center text-sm text-navy-600">
              لم تُرسل أي إيصالات دفع بعد — اضغط على زر السداد في الدورة أعلاه لإرسال إيصال التحويل.
            </div>
          ) : (
            <EmptyState
              title="لا توجد مدفوعات مسجلة"
              description="يمكنك إرسال إيصال التحويل أو الدفع من هنا."
              action={<ButtonLink to="/student/pay" variant="gold">إرسال إيصال دفع</ButtonLink>}
            />
          )
        ) : (
          <Table<PaymentWithDetails>
            data={payments}
            getRowKey={(row) => row.id}
            columns={[
              { key: 'item', header: 'البيان', render: (row) => paymentItemTitle(row) },
              {
                key: 'amount',
                header: 'المبلغ',
                render: (row) => (
                  <div className="space-y-0.5">
                    <span className="font-semibold">{formatEgp(row.amount_egp)}</span>
                    {Number(row.discount_egp) > 0 && (
                      <p className="text-[11px] font-bold text-emerald-700">
                        + خصم {formatEgp(row.discount_egp)}
                      </p>
                    )}
                  </div>
                ),
              },
              { key: 'method', header: 'الطريقة', render: (row) => paymentMethodLabels[row.method] },
              {
                key: 'status',
                header: 'الحالة',
                render: (row) => (
                  <div className="space-y-1">
                    <StatusBadge status={row.status} />
                    {row.decision_reason && <p className="text-[11px] text-rose-600">{row.decision_reason}</p>}
                  </div>
                ),
              },
              { key: 'date', header: 'التاريخ', render: (row) => formatDateAr(row.submitted_at) },
              {
                key: 'receipt',
                header: 'الإيصال',
                render: (row) => (
                  <Button size="sm" variant="outline" onClick={() => openReceipt(row.receipt_path)}>
                    عرض
                  </Button>
                ),
              },
            ]}
          />
        )}
      </section>
    </div>
  )
}
