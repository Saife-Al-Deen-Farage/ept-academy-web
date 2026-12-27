import { useMemo, useState } from 'react'
import { AlertTriangle, Eye } from 'lucide-react'
import { AdminUserInspectorModal } from '@/components/AdminUserInspectorModal'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import {
  paymentItemTitle,
  useDecidePayment,
  usePendingPayments,
  type PaymentWithDetails,
} from '@/features/payments/usePayments'
import { useAllProfiles } from '@/features/profile/useProfile'
import { paymentMethodLabels } from '@/lib/labels'
import { openReceipt } from '@/lib/storage'
import { formatDateTimeAr, formatEgp, whatsappLink } from '@/lib/utils'
import type { Profile } from '@/types/db'

function formatFullDayTimeAr(iso: string | null | undefined): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return formatDateTimeAr(iso)
  }
}

export function AdminPaymentsPage() {
  const { user } = useAuth()
  const { data: pending = [], isLoading } = usePendingPayments()
  const { data: profiles = [] } = useAllProfiles()
  const decide = useDecidePayment()
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({})
  const [inspectedUser, setInspectedUser] = useState<Profile | null>(null)

  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of pending) {
      const targetKey = p.course_id ?? p.scholarship_enrollment_id ?? p.certificate_id ?? ''
      const key = `${p.student_id}:${p.purpose}:${targetKey}:${Number(p.amount_egp) || 0}`
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    const dupes = new Set<string>()
    for (const [k, v] of counts.entries()) {
      if (v > 1) dupes.add(k)
    }
    return dupes
  }, [pending])

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل المدفوعات...</p>

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">مراجعة المدفوعات المعلقة</h1>

      {pending.length === 0 ? (
        <EmptyState title="لا توجد مدفوعات معلقة" />
      ) : (
        <Table<PaymentWithDetails>
          data={pending}
          getRowKey={(row) => row.id}
          columns={[
            {
              key: 'student',
              header: 'الطالب',
              render: (row) => {
                const wa = row.profiles?.phone
                  ? whatsappLink(
                      row.profiles.phone,
                      `مرحباً ${row.profiles.full_name || ''}، بخصوص إيصال الدفع (${paymentItemTitle(row)}) بمبلغ ${formatEgp(row.amount_egp)} في أكاديمية EPT.`
                    )
                  : null
                return (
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
                    <div className="flex flex-wrap items-center gap-2">
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-block text-[11px] font-bold text-emerald-700 underline">
                          تواصل واتساب
                        </a>
                      )}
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
                  </div>
                )
              },
            },
            { key: 'item', header: 'البيان', render: (row) => paymentItemTitle(row) },
            {
              key: 'note',
              header: 'الملاحظات / الليدر / الباقة',
              render: (row) =>
                row.note ? (
                  <p className="max-w-52 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-950">
                    {row.note}
                  </p>
                ) : (
                  <span className="text-xs text-navy-400">—</span>
                ),
            },
            {
              key: 'amount',
              header: 'التحويل وتاريخ الطلب',
              render: (row) => {
                const targetKey = row.course_id ?? row.scholarship_enrollment_id ?? row.certificate_id ?? ''
                const isDup = duplicateKeys.has(`${row.student_id}:${row.purpose}:${targetKey}:${Number(row.amount_egp) || 0}`)
                return (
                <div className="text-xs space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-bold text-navy-950">{formatEgp(row.amount_egp)}</p>
                    {Number(row.discount_egp) > 0 && (
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        كود خصم: -{formatEgp(row.discount_egp)}
                      </span>
                    )}
                    <StatusBadge status={row.status} label="قيد المراجعة" />
                    {isDup && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        <AlertTriangle className="h-3 w-3" />
                        تنبيه: طلب مكرر
                      </span>
                    )}
                  </div>
                  <p>{paymentMethodLabels[row.method]}</p>
                  {row.sender_number && <p dir="ltr">من: {row.sender_number}</p>}
                  <p className="font-semibold text-navy-800">
                    أُرسل الطلب: {formatFullDayTimeAr(row.submitted_at)}
                  </p>
                  {row.transferred_at && (
                    <p className="text-navy-500">
                      وقت التحويل المسجل: {formatFullDayTimeAr(row.transferred_at)}
                    </p>
                  )}
                </div>
                )
              },
            },
            {
              key: 'receipt',
              header: 'الإيصال',
              render: (row) => (
                <Button size="sm" variant="outline" onClick={() => openReceipt(row.receipt_path)}>
                  عرض الإيصال
                </Button>
              ),
            },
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
                      اعتماد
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
