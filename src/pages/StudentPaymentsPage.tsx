import { StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { paymentItemTitle, useMyPayments, type PaymentWithDetails } from '@/features/payments/usePayments'
import { paymentMethodLabels } from '@/lib/labels'
import { openReceipt } from '@/lib/storage'
import { formatDateAr, formatEgp } from '@/lib/utils'

export function StudentPaymentsPage() {
  const { user } = useAuth()
  const { data: payments = [], isLoading } = useMyPayments(user?.id)

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل المدفوعات...</p>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">مدفوعاتي</h1>
        <ButtonLink to="/student/pay" size="sm" variant="gold">
          إرسال إيصال جديد
        </ButtonLink>
      </div>

      {payments.length === 0 ? (
        <EmptyState
          title="لا توجد مدفوعات مسجلة"
          description="يمكنك إرسال إيصال التحويل أو الدفع من هنا."
          action={<ButtonLink to="/student/pay" variant="gold">إرسال إيصال دفع</ButtonLink>}
        />
      ) : (
        <Table<PaymentWithDetails>
          data={payments}
          getRowKey={(row) => row.id}
          columns={[
            { key: 'item', header: 'البيان', render: (row) => paymentItemTitle(row) },
            { key: 'amount', header: 'المبلغ', render: (row) => formatEgp(row.amount_egp) },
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
    </div>
  )
}
