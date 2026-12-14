import { useState } from 'react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import {
  useDecideInstructorApp,
  useDecideRoomPrice,
  useInstructorAppsAdmin,
  useLiveRooms,
} from '@/features/community/useCommunity'
import { formatEgp } from '@/lib/utils'
import type { InstructorApplication, LiveRoom } from '@/types/db'

export function AdminCommunityPage() {
  const { data: apps = [] } = useInstructorAppsAdmin()
  const { data: rooms = [] } = useLiveRooms()
  const decideApp = useDecideInstructorApp()
  const decideRoom = useDecideRoomPrice()

  const [feeMap, setFeeMap] = useState<Record<string, string>>({})
  const [priceMap, setPriceMap] = useState<Record<string, string>>({})

  const paidRooms = rooms.filter((r) => r.is_paid)

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-bold text-navy-900">طلبات المدربين وتسعير الغرف</h1>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">طلبات الانضمام كمدرب</h2>
        {apps.length === 0 ? (
          <EmptyState title="لا توجد طلبات مدربين" />
        ) : (
          <Table<InstructorApplication>
            data={apps}
            getRowKey={(a) => a.id}
            columns={[
              { key: 'name', header: 'الاسم', render: (a) => a.full_name },
              { key: 'phone', header: 'الهاتف', render: (a) => <span dir="ltr">{a.phone}</span> },
              { key: 'spec', header: 'التخصص', render: (a) => a.specialty_ar },
              { key: 'status', header: 'الحالة', render: (a) => <StatusBadge status={a.status} /> },
              {
                key: 'actions',
                header: 'الإجراء',
                render: (a) =>
                  a.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => decideApp.mutate({ id: a.id, userId: a.user_id, status: 'approved' })}
                      >
                        قبول كمدرب
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => decideApp.mutate({ id: a.id, userId: a.user_id, status: 'rejected' })}
                      >
                        رفض
                      </Button>
                    </div>
                  ),
              },
            ]}
          />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">موافقة تسعير غرف المدربين المدفوعة</h2>
        {paidRooms.length === 0 ? (
          <EmptyState title="لا توجد غرف مدفوعة حالياً" />
        ) : (
          <Table<LiveRoom>
            data={paidRooms}
            getRowKey={(r) => r.id}
            columns={[
              { key: 'title', header: 'الغرفة', render: (r) => r.title_ar },
              { key: 'req', header: 'السعر المقترح', render: (r) => formatEgp(r.requested_price_egp) },
              { key: 'status', header: 'الحالة', render: (r) => <StatusBadge status={r.price_status} /> },
              {
                key: 'fee',
                header: 'تحديد السعر ونسبة الأكاديمية (%)',
                render: (r) => (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      placeholder="السعر"
                      value={priceMap[r.id] ?? String(r.requested_price_egp)}
                      onChange={(e) => setPriceMap((m) => ({ ...m, [r.id]: e.target.value }))}
                      className="w-24 rounded-lg border border-navy-200 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="نسبة %"
                      value={feeMap[r.id] ?? '20'}
                      onChange={(e) => setFeeMap((m) => ({ ...m, [r.id]: e.target.value }))}
                      className="w-20 rounded-lg border border-navy-200 px-2 py-1 text-xs"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        decideRoom.mutate({
                          id: r.id,
                          status: 'approved',
                          approvedPrice: Number(priceMap[r.id] ?? r.requested_price_egp) || 0,
                          academyFeePercent: Number(feeMap[r.id] ?? 20) || 0,
                        })
                      }
                    >
                      اعتماد
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </section>
    </div>
  )
}
