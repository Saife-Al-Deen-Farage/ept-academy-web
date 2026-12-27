import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Award, Send, Ticket, UserPlus, Users, Video } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import { useCertificateTemplates } from '@/features/exams/useExams'
import { useAllProfiles } from '@/features/profile/useProfile'
import { useSendBulkSupportMessage } from '@/features/support/useSupportMessages'
import { supabase } from '@/lib/supabase'
import {
  useDecideInstructorApp,
  useDecideRoomPrice,
  useDecideRoomTicket,
  useDeleteLiveRoom,
  useInstructorAppsAdmin,
  useLiveRooms,
  useRoomTicketsAdmin,
  useSendRoomMessage,
  useUpdateLiveRoom,
} from '@/features/community/useCommunity'
import { openReceipt, publicMediaUrl } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'
import type { InstructorApplication, LiveRoom } from '@/types/db'

export function AdminCommunityPage() {
  const { user } = useAuth()
  const { data: apps = [] } = useInstructorAppsAdmin()
  const { data: rooms = [] } = useLiveRooms()
  const { data: tickets = [] } = useRoomTicketsAdmin(true)
  const decideApp = useDecideInstructorApp()
  const decideRoom = useDecideRoomPrice()
  const decideTicket = useDecideRoomTicket()
  const updateRoom = useUpdateLiveRoom()
  const deleteRoom = useDeleteLiveRoom()
  const { data: certTemplates = [] } = useCertificateTemplates()

  const [feeMap, setFeeMap] = useState<Record<string, string>>({})
  const [priceMap, setPriceMap] = useState<Record<string, string>>({})
  const [titleMap, setTitleMap] = useState<Record<string, string>>({})

  const [certModalRoom, setCertModalRoom] = useState<LiveRoom | null>(null)
  const [membersModalRoom, setMembersModalRoom] = useState<LiveRoom | null>(null)
  const [certEnabled, setCertEnabled] = useState(false)
  const [certApproved, setCertApproved] = useState(false)
  const [certTitle, setCertTitle] = useState('')
  const [certRights, setCertRights] = useState('')
  const [certFee, setCertFee] = useState('0')
  const [certTemplateId, setCertTemplateId] = useState('')

  function openCertModal(room: LiveRoom) {
    setCertModalRoom(room)
    setCertEnabled(Boolean(room.has_certificate))
    setCertApproved(Boolean(room.certificate_approved))
    setCertTitle(room.certificate_title_ar || `شهادة حضور: ${room.title_ar}`)
    setCertRights(room.certificate_rights_ar || 'شهادة حضور ومشاركة صادرة من أكاديمية EPT')
    setCertFee(String(room.certificate_fee_egp ?? 0))
    setCertTemplateId(room.certificate_template_id || '')
  }

  const pendingAppsCount = apps.filter((a) => a.status === 'pending').length
  const pendingRoomsCount = rooms.filter(
    (r) =>
      r.price_status === 'pending' ||
      (!r.is_active && r.price_status !== 'rejected') ||
      (r.has_certificate && !r.certificate_approved)
  ).length
  const pendingTicketsCount = tickets.filter((t) => t.status === 'pending').length

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-navy-900">طلبات المدربين وتسعير الغرف</h1>
        <p className="text-xs text-navy-500">اضغط على أي قسم لفتحه — الأقسام التي بها طلبات أو تذاكر معلقة يظهر عليها تنبيه أحمر.</p>
      </div>

      <CollapsibleSection
        title="طلبات الانضمام كمدرب"
        subtitle="قبول أو رفض طلبات المدربين الجدد"
        urgentCount={pendingAppsCount}
        badge={`${apps.length} طلب`}
        icon={<UserPlus className="h-5 w-5" />}
        defaultOpen={false}
      >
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
      </CollapsibleSection>

      <CollapsibleSection
        title="اعتماد وإدارة جميع غرف المحاضرات"
        subtitle="التحكم في الأسعار، الفتح والإغلاق، الأعضاء، وتصميم شهادات الغرف"
        urgentCount={pendingRoomsCount}
        badge={`${rooms.length} غرفة`}
        icon={<Video className="h-5 w-5" />}
        defaultOpen={false}
      >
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
                    {r.price_status !== 'approved' ? (
                      <>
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
                        {r.price_status !== 'rejected' && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              decideRoom.mutate({
                                id: r.id,
                                status: 'rejected',
                                approvedPrice: 0,
                                academyFeePercent: 0,
                              })
                            }
                          >
                            رفض
                          </Button>
                        )}
                      </>
                    ) : r.is_paid ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          decideRoom.mutate({
                            id: r.id,
                            status: 'approved',
                            approvedPrice: Number(priceMap[r.id] ?? r.approved_price_egp ?? r.requested_price_egp) || 0,
                            academyFeePercent: Number(feeMap[r.id] ?? r.academy_fee_percent ?? 20) || 0,
                          })
                        }
                      >
                        تحديث السعر والنسبة
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setMembersModalRoom(r)}
                    >
                      <Users className="h-3.5 w-3.5" />
                      الأعضاء والرسائل{r.is_members_only ? ` (${r.allowed_member_ids?.length ?? 0})` : ''}
                    </Button>
                    <Button
                      size="sm"
                      variant={r.has_certificate && !r.certificate_approved ? 'gold' : 'outline'}
                      onClick={() => openCertModal(r)}
                    >
                      <Award className="h-3.5 w-3.5" />
                      {r.has_certificate && !r.certificate_approved
                        ? 'اعتماد وتصميم الشهادة'
                        : r.has_certificate
                          ? 'تعديل الشهادة'
                          : 'إعداد شهادة'}
                    </Button>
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
      </CollapsibleSection>

      <CollapsibleSection
        title="تذاكر ومدفوعات الغرف + تسوية أرباح المنصة والمدربين"
        subtitle="مراجعة إيصالات التذاكر وحساب عمولة الأكاديمية وصافي مستحق المدرب تلقائياً"
        urgentCount={pendingTicketsCount}
        badge={`${tickets.length} تذكرة`}
        icon={<Ticket className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-navy-500">
              كل مدفوعات الغرف بتمر عبر حسابات الأكاديمية، والنظام بيحسب تلقائياً عمولتك (%) وصافي مستحق المدرب.
            </p>
          {(() => {
            const approvedTickets = tickets.filter((t) => t.status === 'approved')
            const totalSales = approvedTickets.reduce((s, t) => s + Number(t.amount_egp || 0), 0)
            const totalAcademyProfit = approvedTickets.reduce((s, t) => s + Number(t.academy_fee_egp || 0), 0)
            const totalInstructorNet = approvedTickets.reduce((s, t) => s + Number(t.instructor_net_egp || 0), 0)
            return (
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-xl bg-navy-100 px-3 py-1.5 font-bold text-navy-900">
                  إجمالي التذاكر: {formatEgp(totalSales)}
                </span>
                <span className="rounded-xl bg-emerald-100 px-3 py-1.5 font-bold text-emerald-900">
                  ربح الأكاديمية: {formatEgp(totalAcademyProfit)}
                </span>
                <span className="rounded-xl bg-gold-100 px-3 py-1.5 font-bold text-navy-950">
                  مستحقات المدربين: {formatEgp(totalInstructorNet)}
                </span>
              </div>
            )
          })()}
        </div>

        {tickets.length === 0 ? (
          <EmptyState title="لا توجد تذاكر غرف مدفوعة بعد" />
        ) : (
          <Table
            data={tickets}
            getRowKey={(t) => t.id}
            columns={[
              { key: 'student', header: 'الطالب', render: (t) => t.profiles?.full_name || 'طالب' },
              { key: 'room', header: 'الغرفة', render: (t) => t.live_rooms?.title_ar || '—' },
              { key: 'amount', header: 'المبلغ', render: (t) => formatEgp(t.amount_egp) },
              {
                key: 'split',
                header: 'عمولة الأكاديمية / صافي المدرب',
                render: (t) =>
                  t.status === 'approved'
                    ? `${formatEgp(t.academy_fee_egp)} (${t.live_rooms?.academy_fee_percent ?? 0}%) / ${formatEgp(t.instructor_net_egp)}`
                    : `نسبة الغرفة: ${t.live_rooms?.academy_fee_percent ?? 0}%`,
              },
              {
                key: 'receipt',
                header: 'الإيصال',
                render: (t) => (
                  <Button size="sm" variant="outline" onClick={() => openReceipt(t.receipt_path)}>
                    عرض
                  </Button>
                ),
              },
              { key: 'status', header: 'الحالة', render: (t) => <StatusBadge status={t.status} /> },
              {
                key: 'action',
                header: 'القرار',
                render: (t) =>
                  t.status === 'pending' && user ? (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="gold"
                        onClick={() =>
                          decideTicket.mutate({
                            id: t.id,
                            status: 'approved',
                            amountEgp: Number(t.amount_egp),
                            academyFeePercent: Number(t.live_rooms?.academy_fee_percent ?? 20),
                            decidedBy: user.id,
                          })
                        }
                      >
                        اعتماد
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          decideTicket.mutate({
                            id: t.id,
                            status: 'rejected',
                            amountEgp: Number(t.amount_egp),
                            academyFeePercent: 0,
                            decidedBy: user.id,
                            reason: 'تعذر التحقق من الإيصال',
                          })
                        }
                      >
                        رفض
                      </Button>
                    </div>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
        )}
        </div>
      </CollapsibleSection>

      {certModalRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs"
          onClick={() => setCertModalRoom(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-gold-600" />
                <h3 className="text-lg font-bold text-navy-950">
                  تصميم واعتماد شهادة الورشة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCertModalRoom(null)}
                className="rounded-xl px-2.5 py-1 text-xs font-bold text-navy-500 hover:bg-navy-100"
              >
                إغلاق ✕
              </button>
            </div>
            <p className="text-xs text-navy-600">
              الغرفة: <strong>{certModalRoom.title_ar}</strong> — ستظهر بيانات الطالب المسجل (الاسم، التاريخ، رقم الشهادة ورمز QR) تلقائياً على التصميم الذي تحدده هنا.
            </p>

            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-navy-800">
                <input
                  type="checkbox"
                  checked={certEnabled}
                  onChange={(e) => setCertEnabled(e.target.checked)}
                />
                تفعيل إمكانية إصدار شهادة لهذه الغرفة
              </label>

              {certEnabled && (
                <>
                  <Input
                    label="اسم / عنوان الشهادة الذي سيظهر للطالب"
                    value={certTitle}
                    onChange={(e) => setCertTitle(e.target.value)}
                    placeholder={`شهادة حضور: ${certModalRoom.title_ar}`}
                  />
                  <Textarea
                    label="محتوى / نص الشهادة المعتمد"
                    rows={3}
                    value={certRights}
                    onChange={(e) => setCertRights(e.target.value)}
                    placeholder="شهادة حضور ومشاركة صادرة من أكاديمية EPT"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="رسوم الشهادة (ج.م — 0 للمجانية)"
                      type="number"
                      min="0"
                      value={certFee}
                      onChange={(e) => setCertFee(e.target.value)}
                      dir="ltr"
                    />
                    <Select
                      label="تصميم / قالب الشهادة"
                      value={certTemplateId}
                      onChange={(e) => setCertTemplateId(e.target.value)}
                      options={[
                        { value: '', label: 'التصميم الافتراضي للأكاديمية' },
                        ...certTemplates.map((t) => ({
                          value: t.id,
                          label: t.is_default ? `${t.name_ar} (الافتراضي)` : t.name_ar,
                        })),
                      ]}
                    />
                  </div>
                  <label className="flex items-center gap-2 rounded-xl border border-gold-300 bg-gold-50/70 p-3 text-sm font-bold text-navy-900">
                    <input
                      type="checkbox"
                      checked={certApproved}
                      onChange={(e) => setCertApproved(e.target.checked)}
                    />
                    اعتماد الشهادة وإتاحتها للطلاب المسجلين داخل الغرفة
                  </label>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCertModalRoom(null)}>
                إلغاء
              </Button>
              <Button
                type="button"
                variant="gold"
                loading={updateRoom.isPending}
                onClick={async () => {
                  await updateRoom.mutateAsync({
                    id: certModalRoom.id,
                    hasCertificate: certEnabled,
                    certificateApproved: certEnabled ? certApproved : false,
                    certificateTitleAr: certTitle,
                    certificateRightsAr: certRights,
                    certificateFeeEgp: Number(certFee) || 0,
                    certificateTemplateId: certTemplateId || null,
                  })
                  setCertModalRoom(null)
                }}
              >
                حفظ واعتماد إعدادات الشهادة
              </Button>
            </div>
          </div>
        </div>
      )}
      {membersModalRoom && (
        <RoomMembersModal room={membersModalRoom} onClose={() => setMembersModalRoom(null)} />
      )}
    </div>
  )
}

function RoomMembersModal({ room, onClose }: { room: LiveRoom; onClose: () => void }) {
  const { user } = useAuth()
  const { data: profiles = [] } = useAllProfiles()
  const { data: courses = [] } = useCourses(true)
  const updateRoom = useUpdateLiveRoom()
  const sendBulk = useSendBulkSupportMessage()
  const sendRoomMsg = useSendRoomMessage()

  const { data: approvedEnrollments = [] } = useQuery({
    queryKey: ['approved-enrollments-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('enrollments')
        .select('student_id, course_id')
        .eq('status', 'approved')
      if (error) throw error
      return data ?? []
    },
  })

  const [courseFilter, setCourseFilter] = useState('')
  const [search, setSearch] = useState('')
  const [isMembersOnly, setIsMembersOnly] = useState(Boolean(room.is_members_only))
  const [selectedIds, setSelectedIds] = useState<string[]>(room.allowed_member_ids ?? [])
  const [groupMsg, setGroupMsg] = useState('')
  const [groupLink, setGroupLink] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const filteredProfiles = profiles.filter((p) => {
    if (courseFilter) {
      const enrolled = approvedEnrollments.some((e) => e.course_id === courseFilter && e.student_id === p.id)
      if (!enrolled) return false
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return p.full_name.toLowerCase().includes(q) || p.phone.includes(q)
    }
    return true
  })

  function toggleStudent(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function selectAllFiltered() {
    const next = new Set(selectedIds)
    filteredProfiles.forEach((p) => next.add(p.id))
    setSelectedIds(Array.from(next))
  }

  function deselectAllFiltered() {
    const filteredSet = new Set(filteredProfiles.map((p) => p.id))
    setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)))
  }

  async function handleSaveMembers() {
    await updateRoom.mutateAsync({
      id: room.id,
      isMembersOnly,
      allowedMemberIds: selectedIds,
    })
    setStatusMsg(`تم حفظ إعدادات الغرفة (${selectedIds.length} عضو محدد) ✓`)
  }

  async function handleSendGroupMessage() {
    if (!groupMsg.trim() && !groupLink.trim()) return
    const fullText = [
      `[${room.title_ar}]`,
      groupMsg.trim(),
      groupLink.trim() ? `رابط الجروب: ${groupLink.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    if (selectedIds.length > 0) {
      await sendBulk.mutateAsync({ studentIds: selectedIds, body: fullText })
    }
    if (user) {
      await sendRoomMsg.mutateAsync({ roomId: room.id, senderId: user.id, body: fullText })
    }
    setGroupMsg('')
    setGroupLink('')
    setStatusMsg(
      selectedIds.length > 0
        ? `تم إرسال الرسالة والرابط لـ ${selectedIds.length} عضو + داخل شات الغرفة بنجاح ✓`
        : 'تم نشر الرسالة والرابط داخل شات الغرفة بنجاح ✓',
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto space-y-4 rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-navy-950">أعضاء الغرفة والرسائل الجماعية</h3>
            <p className="text-xs text-navy-500">الغرفة: {room.title_ar}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-2.5 py-1 text-xs font-bold text-navy-500 hover:bg-navy-100"
          >
            إغلاق ✕
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="تصفية حسب المشتركين في دورة معينة"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            options={[
              { value: '', label: 'كل المستخدمين والطلاب' },
              ...courses.map((c) => ({ value: c.id, label: c.title_ar })),
            ]}
          />
          <Input
            label="بحث بالاسم أو الهاتف"
            placeholder="ابحث لاستثناء أو تحديد طالب..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={selectAllFiltered}>
              تحديد الكل ({filteredProfiles.length})
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={deselectAllFiltered}>
              إلغاء تحديد الكل
            </Button>
          </div>
          <span className="text-xs font-bold text-navy-800">المحددون: {selectedIds.length}</span>
        </div>

        <div className="max-h-48 overflow-y-auto rounded-2xl border border-navy-100 divide-y divide-navy-50">
          {filteredProfiles.length === 0 ? (
            <p className="p-4 text-center text-xs text-navy-500">لا يوجد طلاب مطابقون للتصفية</p>
          ) : (
            filteredProfiles.map((p) => (
              <label
                key={p.id}
                className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-navy-50/50 cursor-pointer"
              >
                <span className="flex items-center gap-2 font-semibold text-navy-900">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(p.id)}
                    onChange={() => toggleStudent(p.id)}
                  />
                  {p.full_name || 'بدون اسم'}
                </span>
                <span className="text-navy-500" dir="ltr">
                  {p.phone}
                </span>
              </label>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-300 bg-gold-50/60 p-3">
          <label className="flex items-center gap-2 text-xs font-bold text-navy-950">
            <input
              type="checkbox"
              checked={isMembersOnly}
              onChange={(e) => setIsMembersOnly(e.target.checked)}
            />
            قصر ظهور ودخول هذه الغرفة على الأعضاء المحددين فقط
          </label>
          <Button type="button" size="sm" variant="gold" loading={updateRoom.isPending} onClick={handleSaveMembers}>
            حفظ أعضاء الغرفة
          </Button>
        </div>

        <div className="space-y-3 rounded-2xl border border-navy-100 bg-navy-50/40 p-4">
          <p className="text-xs font-bold text-navy-950">
            إرسال رسالة جماعية + رابط (واتساب / تليجرام) لأعضاء المجموعة:
          </p>
          <Textarea
            label="نص الرسالة الجماعية"
            rows={2}
            placeholder="مثال: أهلاً بكم في مجموعة التصميم، انضموا لجروب الواتساب من الرابط أدناه..."
            value={groupMsg}
            onChange={(e) => setGroupMsg(e.target.value)}
          />
          <Input
            label="رابط جروب واتساب / تليجرام (اختياري)"
            dir="ltr"
            placeholder="https://chat.whatsapp.com/... أو https://t.me/..."
            value={groupLink}
            onChange={(e) => setGroupLink(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="primary"
            loading={sendBulk.isPending || sendRoomMsg.isPending}
            onClick={handleSendGroupMessage}
          >
            <Send className="h-3.5 w-3.5" />
            إرسال للأعضاء المحددين ({selectedIds.length}) + شات الغرفة
          </Button>
        </div>

        {statusMsg && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">{statusMsg}</p>}
      </div>
    </div>
  )
}
