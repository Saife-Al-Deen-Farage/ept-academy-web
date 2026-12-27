import { useState } from 'react'
import { Eye } from 'lucide-react'
import { AdminUserInspectorModal } from '@/components/AdminUserInspectorModal'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import {
  useDecideEnrollment,
  usePendingEnrollments,
  type EnrollmentWithDetails,
} from '@/features/enrollments/useEnrollments'
import { useAllProfiles } from '@/features/profile/useProfile'
import { formatDateAr } from '@/lib/utils'
import type { Profile } from '@/types/db'

export function AdminEnrollmentsPage() {
  const { user } = useAuth()
  const { data: pending = [], isLoading } = usePendingEnrollments()
  const { data: profiles = [] } = useAllProfiles()
  const decide = useDecideEnrollment()
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({})
  const [inspectedUser, setInspectedUser] = useState<Profile | null>(null)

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
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      const found = profiles.find((u) => u.id === row.student_id)
                      if (found) setInspectedUser(found)
                    }}
                    className="text-right font-bold text-navy-950 underline decoration-gold-400/70 underline-offset-4 transition hover:text-navy-700"
                  >
                    {row.profiles?.full_name || '—'}
                  </button>
                  <p className="text-xs text-navy-500" dir="ltr">{row.profiles?.phone}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const found = profiles.find((u) => u.id === row.student_id)
                      if (found) setInspectedUser(found)
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-navy-700 hover:text-gold-700"
                  >
                    <Eye className="h-3 w-3" />
                    ملف الطالب
                  </button>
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
      <AdminUserInspectorModal user={inspectedUser} onClose={() => setInspectedUser(null)} />
    </div>
  )
}
