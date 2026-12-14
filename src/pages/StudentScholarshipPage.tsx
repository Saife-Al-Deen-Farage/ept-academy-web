import { GoldBadge, StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { AnimatedProgress } from '@/components/ui/Motion'
import { useAuth } from '@/features/auth/useAuth'
import { buildInstallmentSchedule, summarizeInstallments } from '@/features/scholarship/installments'
import {
  useCancelScholarshipRequest,
  useMyScholarshipEnrollments,
} from '@/features/scholarship/useScholarship'
import { installmentLabel, scholarshipStatusLabels } from '@/lib/labels'
import { formatDateAr, formatEgp } from '@/lib/utils'

export function StudentScholarshipPage() {
  const { user } = useAuth()
  const { data: enrollments = [], isLoading } = useMyScholarshipEnrollments(user?.id)
  const cancelRequest = useCancelScholarshipRequest()

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل بيانات المنحة...</p>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">منحتي الشاملة والأقساط</h1>
        <ButtonLink to="/scholarship" variant="outline" size="sm">
          تفاصيل المنحة
        </ButtonLink>
      </div>

      {enrollments.length === 0 ? (
        <EmptyState
          title="لم تتقدم للمنحة الشاملة بعد"
          description="تعرّف على خطة المنحة الشاملة والمزايا والعضوية الذهبية."
          action={
            <ButtonLink to="/scholarship" variant="gold">
              استعراض المنحة الشاملة
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-6">
          {enrollments.map((item) => {
            const schedule = buildInstallmentSchedule(
              item.total_price_egp,
              item.installments_count,
              item.payments ?? []
            )
            const summary = summarizeInstallments(schedule)
            const isGold = item.status === 'approved' || item.status === 'completed'

            return (
              <Card key={item.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-navy-950">
                      {item.scholarship_programs?.title_ar ?? 'المنحة الشاملة'}
                    </h2>
                    <StatusBadge status={item.status} label={scholarshipStatusLabels[item.status]} />
                    {isGold && <GoldBadge />}
                  </div>
                  {item.status === 'pending' && (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={cancelRequest.isPending}
                      onClick={() => cancelRequest.mutate(item.id)}
                    >
                      إلغاء الطلب
                    </Button>
                  )}
                </div>

                {item.decision_reason && (
                  <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
                    سبب القرار: {item.decision_reason}
                  </p>
                )}

                <div className="grid gap-3 rounded-xl bg-navy-50/70 p-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-navy-500">إجمالي المنحة</p>
                    <p className="font-bold text-navy-950">{formatEgp(item.total_price_egp)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-navy-500">المدفوع</p>
                    <p className="font-bold text-emerald-700">{formatEgp(summary.paidAmount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-navy-500">المتبقي</p>
                    <p className="font-bold text-navy-950">{formatEgp(summary.remainingAmount)}</p>
                  </div>
                </div>

                <AnimatedProgress
                  value={summary.paidAmount}
                  max={item.total_price_egp}
                  label={`تقدم سداد الأقساط (${summary.paidCount} من ${summary.totalCount})`}
                />

                {item.status !== 'rejected' && item.status !== 'cancelled' && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {schedule.map((row) => (
                      <div
                        key={row.number}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-navy-100 p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-navy-900">{installmentLabel(row.number)}</span>
                          <StatusBadge
                            status={
                              row.state === 'paid'
                                ? 'approved'
                                : row.state === 'pending'
                                  ? 'pending'
                                  : row.state === 'rejected'
                                    ? 'rejected'
                                    : 'neutral'
                            }
                            label={
                              row.state === 'paid'
                                ? 'مسدد'
                                : row.state === 'pending'
                                  ? 'قيد المراجعة'
                                  : row.state === 'rejected'
                                    ? 'مرفوض'
                                    : 'مستحق'
                            }
                          />
                        </div>
                        <p className="text-base font-bold text-navy-950">{formatEgp(row.amount)}</p>
                        {row.payment?.submitted_at && (
                          <p className="text-[11px] text-navy-400">{formatDateAr(row.payment.submitted_at)}</p>
                        )}
                        {row.payment?.decision_reason && (
                          <p className="text-[11px] text-rose-600">{row.payment.decision_reason}</p>
                        )}
                        {(row.state === 'due' || row.state === 'rejected') && (
                          <ButtonLink
                            to={`/student/pay?scholarshipId=${item.id}&installment=${row.number}&amount=${row.amount}`}
                            size="sm"
                            variant="gold"
                          >
                            دفع القسط
                          </ButtonLink>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
