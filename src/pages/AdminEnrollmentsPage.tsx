import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import {
  useDecideEnrollment,
  usePendingEnrollments,
  type EnrollmentWithDetails,
} from '@/features/enrollments/useEnrollments'
import { formatDateAr } from '@/lib/utils'

export function AdminEnrollmentsPage() {
  const { user } = useAuth()
  const { data: pending = [], isLoading } = usePendingEnrollments()
  const decide = useDecideEnrollment()
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({})

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل الطلبات...</p>

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">طلبات التسجيل المعلقة</h1>

      {pending.length === 0 ? (
        <EmptyState title="لا توجد طلبات تسجيل معلقة" />
      ) : (
        <Table<EnrollmentWithDetails>
          data={pending}
          getRowKey={(row) => row.id}
          columns={[
            {
              key: 'student',
              header: 'الطالب',
              render: (row) => (
                <div>
                  <p className="font-bold text-navy-950">{row.profiles?.full_name || '—'}</p>
                  <p className="text-xs text-navy-500" dir="ltr">{row.profiles?.phone}</p>
                </div>
              ),
            },
            { key: 'course', header: 'الدورة', render: (row) => row.courses?.title_ar ?? '—' },
            { key: 'date', header: 'تاريخ الطلب', render: (row) => formatDateAr(row.requested_at) },
            {
              key: 'actions',
              header: 'الإجراء',
              render: (row) => (
                <div className="space-y-2 min-w-44">
                  <input
                    type="text"
                    placeholder="سبب الرفض (اختياري)"
                    value={reasonMap[row.id] ?? ''}
                    onChange={(e) => setReasonMap((m) => ({ ...m, [row.id]: e.target.value }))}
                    className="w-full rounded-lg border border-navy-200 px-2 py-1 text-xs"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={decide.isPending}
                      onClick={() =>
                        user && decide.mutate({ id: row.id, status: 'approved', decidedBy: user.id })
                      }
                    >
                      قبول
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={decide.isPending}
                      onClick={() =>
                        user &&
                        decide.mutate({
                          id: row.id,
                          status: 'rejected',
                          decidedBy: user.id,
                          reason: reasonMap[row.id],
                        })
                      }
                    >
                      رفض
                    </Button>
                  </div>
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  )
}
