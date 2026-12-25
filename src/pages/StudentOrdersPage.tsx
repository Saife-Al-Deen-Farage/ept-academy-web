import { StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useMyProductOrders, type ProductOrderWithProduct } from '@/features/products/useProducts'
import { paymentMethodLabels } from '@/lib/labels'
import { openReceipt } from '@/lib/storage'
import { formatDateAr, formatEgp } from '@/lib/utils'

export function StudentOrdersPage() {
  const { user } = useAuth()
  const { data: orders = [], isLoading } = useMyProductOrders(user?.id)

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل طلباتك...</p>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">طلبات المنتجات الرقمية</h1>
        <ButtonLink to="/products" size="sm" variant="gold">
          تصفح المنتجات
        </ButtonLink>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="لا توجد طلبات منتجات"
          action={
            <ButtonLink to="/products" variant="gold">
              تصفح المنتجات الرقمية
            </ButtonLink>
          }
        />
      ) : (
        <Table<ProductOrderWithProduct>
          data={orders}
          getRowKey={(r) => r.id}
          columns={[
            {
              key: 'product',
              header: 'المنتج / الباقة',
              render: (r) => (
                <div className="space-y-0.5">
                  <p className="font-semibold text-navy-950">{r.products?.title_ar ?? '—'}</p>
                  {r.note && <p className="text-[11px] font-medium text-navy-600">{r.note}</p>}
                </div>
              ),
            },
            { key: 'email', header: 'الإيميل المستلم', render: (r) => <span dir="ltr">{r.buyer_email}</span> },
            { key: 'amount', header: 'المبلغ', render: (r) => formatEgp(r.amount_egp) },
            { key: 'method', header: 'الطريقة', render: (r) => paymentMethodLabels[r.method] },
            {
              key: 'status',
              header: 'الحالة',
              render: (r) => (
                <div className="space-y-1">
                  <StatusBadge status={r.status} />
                  {r.fulfilled_at && <p className="text-[11px] text-emerald-700">تم التسليم</p>}
                  {r.decision_reason && <p className="text-[11px] text-rose-600">{r.decision_reason}</p>}
                </div>
              ),
            },
            { key: 'date', header: 'التاريخ', render: (r) => formatDateAr(r.submitted_at) },
            {
              key: 'receipt',
              header: 'الإيصال',
              render: (r) => (
                <Button size="sm" variant="outline" onClick={() => openReceipt(r.receipt_path)}>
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
