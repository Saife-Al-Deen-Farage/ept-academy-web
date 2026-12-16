import { useState } from 'react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table } from '@/components/ui/Table'
import {
  useDecideInstructorApp,
  useDecideRoomPrice,
  useDeleteLiveRoom,
  useInstructorAppsAdmin,
  useLiveRooms,
  useUpdateLiveRoom,
} from '@/features/community/useCommunity'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'
import type { InstructorApplication, LiveRoom } from '@/types/db'

export function AdminCommunityPage() {
  const { data: apps = [] } = useInstructorAppsAdmin()
  const { data: rooms = [] } = useLiveRooms()
  const decideApp = useDecideInstructorApp()
  const decideRoom = useDecideRoomPrice()
  const updateRoom = useUpdateLiveRoom()
  const deleteRoom = useDeleteLiveRoom()

  const [feeMap, setFeeMap] = useState<Record<string, string>>({})
  const [priceMap, setPriceMap] = useState<Record<string, string>>({})
  const [titleMap, setTitleMap] = useState<Record<string, string>>({})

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
        <h2 className="text-xl font-bold text-navy-900">اعتماد وإدارة جميع غرف المحاضرات</h2>
        {rooms.length === 0 ? (
          <EmptyState title="لا توجد غرف محاضرات حالياً" />
        ) : (
          <Table<LiveRoom>
            data={rooms}
            getRowKey={(r) => r.id}
            columns={[
              {
                key: 'cover',
                header: 'الصورة',
                render: (r) => {
                  const img = publicMediaUrl(r.cover_path)
                  return (
                    <div className="flex flex-col items-start gap-1">
                      {img && <img src={img} alt={r.title_ar} className="h-10 w-16 rounded-lg object-cover" />}
                      <label className="cursor-pointer rounded border border-navy-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-navy-800 hover:bg-navy-50">
                        {img ? 'تغيير الصورة' : 'رفع صورة'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (f) updateRoom.mutate({ id: r.id, coverFile: f })
                          }}
                        />
                      </label>
                    </div>
                  )
                },
              },
              {
                key: 'title',
                header: 'اسم الغرفة',
                render: (r) => (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={titleMap[r.id] ?? r.title_ar}
                      onChange={(e) => setTitleMap((m) => ({ ...m, [r.id]: e.target.value }))}
                      className="w-44 rounded-lg border border-navy-200 px-2 py-1 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateRoom.mutate({ id: r.id, titleAr: titleMap[r.id] ?? r.title_ar })}
                    >
                      حفظ
                    </Button>
                  </div>
                ),
              },
              {
                key: 'req',
                header: 'النوع / السعر',
                render: (r) => (r.is_paid ? formatEgp(r.approved_price_egp || r.requested_price_egp) : 'مجانية'),
              },
              {
                key: 'status',
                header: 'الحالة',
                render: (r) => (
                  <div className="flex flex-col gap-1">
                    <StatusBadge
                      status={r.price_status === 'approved' && r.is_active ? 'approved' : r.price_status === 'rejected' ? 'rejected' : 'pending'}
                      label={
                        r.price_status !== 'approved'
                          ? r.price_status === 'rejected'
                            ? 'مرفوضة'
                            : 'بانتظار الاعتماد'
                          : r.is_active
                            ? 'مفتوحة للطلاب'
                            : 'مغلقة'
                      }
                    />
                  </div>
                ),
              },
              {
                key: 'actions',
                header: 'التحكم والاعتماد',
                render: (r) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {r.is_paid && (
                      <>
                        <input
                          type="number"
                          placeholder="السعر"
                          value={priceMap[r.id] ?? String(r.requested_price_egp)}
                          onChange={(e) => setPriceMap((m) => ({ ...m, [r.id]: e.target.value }))}
                          className="w-20 rounded-lg border border-navy-200 px-2 py-1 text-xs"
                        />
                        <input
                          type="number"
                          placeholder="%"
                          value={feeMap[r.id] ?? String(r.academy_fee_percent || 20)}
                          onChange={(e) => setFeeMap((m) => ({ ...m, [r.id]: e.target.value }))}
                          className="w-16 rounded-lg border border-navy-200 px-2 py-1 text-xs"
                        />
                      </>
                    )}
                    {r.price_status !== 'approved' && (
                      <Button
                        size="sm"
                        variant="gold"
                        onClick={() =>
                          decideRoom.mutate({
                            id: r.id,
                            status: 'approved',
                            approvedPrice: r.is_paid ? Number(priceMap[r.id] ?? r.requested_price_egp) || 0 : 0,
                            academyFeePercent: r.is_paid ? Number(feeMap[r.id] ?? 20) || 0 : 0,
                          })
                        }
                      >
                        اعتماد وفتح
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateRoom.mutate({ id: r.id, isActive: !r.is_active })}
                    >
                      {r.is_active ? 'إغلاق الغرفة' : 'فتح الغرفة'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`هل تريد حذف غرفة "${r.title_ar}"؟`)) {
                          deleteRoom.mutate(r.id)
                        }
                      }}
                    >
                      حذف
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
