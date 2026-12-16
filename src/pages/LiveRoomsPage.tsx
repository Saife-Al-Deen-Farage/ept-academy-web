import { useState, type FormEvent } from 'react'
import { Download, Send, Video } from 'lucide-react'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { EmptyState } from '@/components/ui/EmptyState'
import { Checkbox, FileInput, Input, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import {
  useCreateLiveRoom,
  useJoinRoom,
  useLiveRooms,
  useRoomAttendance,
  useRoomMessages,
  useSendRoomMessage,
  useUpdateLiveRoom,
} from '@/features/community/useCommunity'
import { downloadCsv } from '@/lib/csv'
import { publicMediaUrl } from '@/lib/storage'
import { formatDateTimeAr, formatEgp, fromDateTimeLocal, safeUrl } from '@/lib/utils'
import type { LiveRoom } from '@/types/db'

export function LiveRoomsPage() {
  const { user, profile, isAdmin, isStaff } = useAuth()
  const { data: rooms = [], isLoading } = useLiveRooms()
  const createRoom = useCreateLiveRoom()
  const joinRoom = useJoinRoom()
  const sendMessage = useSendRoomMessage()
  const updateRoom = useUpdateLiveRoom()

  const [selectedRoom, setSelectedRoom] = useState<LiveRoom | null>(null)
  const { data: attendance = [] } = useRoomAttendance(selectedRoom?.id)
  const { data: messages = [] } = useRoomMessages(selectedRoom?.id)

  // Join attendance
  const [attendeeName, setAttendeeName] = useState(profile?.full_name ?? '')
  const [attendeePhone, setAttendeePhone] = useState(profile?.phone ?? '')
  const [joined, setJoined] = useState(false)
  const [chatText, setChatText] = useState('')

  // Create room (instructor / admin)
  const [titleAr, setTitleAr] = useState('')
  const [descAr, setDescAr] = useState('')
  const [meetingUrl, setMeetingUrl] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [isPaid, setIsPaid] = useState(false)
  const [requestedPrice, setRequestedPrice] = useState('0')
  const [coverFile, setCoverFile] = useState<File | null>(null)

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    await createRoom.mutateAsync({
      instructorId: user.id,
      departmentId: null,
      titleAr,
      descriptionAr: descAr,
      meetingUrl,
      scheduledAt: fromDateTimeLocal(scheduledAt),
      isPaid,
      requestedPriceEgp: Number(requestedPrice) || 0,
      coverFile,
      isAdmin,
    })
    setTitleAr('')
    setDescAr('')
    setMeetingUrl('')
    setScheduledAt('')
    setCoverFile(null)
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault()
    if (!selectedRoom) return
    await joinRoom.mutateAsync({
      roomId: selectedRoom.id,
      studentId: user?.id ?? null,
      name: attendeeName || profile?.full_name || 'طالب',
      phone: attendeePhone || profile?.phone || '000',
    })
    setJoined(true)
  }

  async function handleSendMsg(e: FormEvent) {
    e.preventDefault()
    if (!selectedRoom || !user || !chatText.trim()) return
    await sendMessage.mutateAsync({ roomId: selectedRoom.id, senderId: user.id, body: chatText })
    setChatText('')
  }

  function exportAttendanceExcel() {
    if (!selectedRoom) return
    downloadCsv(
      `attendance-${selectedRoom.title_ar}`,
      ['الاسم', 'رقم الهاتف', 'وقت الحضور'],
      attendance.map((a) => [a.attendee_name, a.attendee_phone, formatDateTimeAr(a.attended_at)])
    )
  }

  const canManageSelected =
    selectedRoom && (isAdmin || (user && selectedRoom.instructor_id === user.id))

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Video className="h-6 w-6 text-navy-700" />
          <h1 className="text-2xl font-bold text-navy-900">غرف المحاضرات الأونلاين</h1>
        </div>
        <p className="text-sm text-navy-600">
          سجّل حضورك بالاسم ورقم الهاتف للدخول إلى غرفة المحاضرة والشات ومتابعة رابط Google Meet / Teams.
        </p>
      </div>

      {isStaff && (
        <CollapsibleSection
          title="إنشاء غرفة محاضرة جديدة (للمدرب والإدارة)"
          subtitle="اضغط هنا لفتح نموذج إضافة غرفة محاضرة ورابط Google Meet / Teams"
          icon={<Video className="h-5 w-5" />}
          defaultOpen={false}
        >
          <form onSubmit={handleCreateRoom} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="عنوان الغرفة / المحاضرة" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
              <Input label="رابط الاجتماع (Meet / Teams / Zoom)" value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} dir="ltr" />
              <Input label="موعد المحاضرة" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} dir="ltr" />
              {isPaid && (
                <Input label="السعر المقترح (ج.م — بموافقة الأدمن)" type="number" min="1" value={requestedPrice} onChange={(e) => setRequestedPrice(e.target.value)} dir="ltr" />
              )}
            </div>
            <Textarea label="تفاصيل المحاضرة" rows={2} value={descAr} onChange={(e) => setDescAr(e.target.value)} />
            <FileInput label="صورة الغرفة (اختياري — لائقة)" file={coverFile} onChange={setCoverFile} />
            <Checkbox label="محاضرة مدفوعة (تخضع لموافقة الأدمن وتحديد رسوم الخدمة)" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
            <Button type="submit" variant="gold" loading={createRoom.isPending}>إنشاء الغرفة</Button>
          </form>
        </CollapsibleSection>
      )}

      {selectedRoom && (
        <Card className="space-y-5 border-2 border-navy-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-navy-950">{selectedRoom.title_ar}</h2>
              {selectedRoom.scheduled_at && (
                <p className="text-xs text-navy-500">الموعد: {formatDateTimeAr(selectedRoom.scheduled_at)}</p>
              )}
            </div>
            <div className="flex gap-2">
              {canManageSelected && (
                <Button size="sm" variant="gold" onClick={exportAttendanceExcel}>
                  <Download className="h-4 w-4" />
                  تصدير الغياب Excel ({attendance.length})
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => { setSelectedRoom(null); setJoined(false) }}>
                إغلاق
              </Button>
            </div>
          </div>

          {canManageSelected && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-200 bg-gold-50/50 p-3 text-xs">
              <span className="font-bold text-navy-900">إدارة الغرفة:</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-navy-200 bg-white px-3 py-1.5 font-semibold text-navy-800 hover:bg-navy-50">
                  تغيير / رفع صورة الغرفة
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (f && selectedRoom) {
                        await updateRoom.mutateAsync({ id: selectedRoom.id, coverFile: f })
                      }
                    }}
                  />
                </label>
                {isAdmin && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const nextTitle = window.prompt('تعديل اسم الغرفة:', selectedRoom.title_ar)
                      if (nextTitle && nextTitle.trim()) {
                        await updateRoom.mutateAsync({ id: selectedRoom.id, titleAr: nextTitle.trim() })
                        setSelectedRoom({ ...selectedRoom, title_ar: nextTitle.trim() })
                      }
                    }}
                  >
                    تغيير الاسم
                  </Button>
                )}
                {isAdmin && (
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedRoom.is_active ? 'danger' : 'gold'}
                    onClick={async () => {
                      const nextActive = !selectedRoom.is_active
                      await updateRoom.mutateAsync({
                        id: selectedRoom.id,
                        isActive: nextActive,
                        priceStatus: 'approved',
                      })
                      setSelectedRoom({ ...selectedRoom, is_active: nextActive, price_status: 'approved' })
                    }}
                  >
                    {selectedRoom.is_active ? 'إغلاق الغرفة' : 'اعتماد وفتح الغرفة'}
                  </Button>
                )}
              </div>
            </div>
          )}

          {!joined && !canManageSelected ? (
            <form onSubmit={handleJoin} className="grid gap-3 rounded-xl bg-navy-50/70 p-4 sm:grid-cols-3 items-end">
              <Input label="الاسم الكامل" required value={attendeeName} onChange={(e) => setAttendeeName(e.target.value)} />
              <Input label="رقم الهاتف" required value={attendeePhone} onChange={(e) => setAttendeePhone(e.target.value)} dir="ltr" />
              <Button type="submit" variant="primary" loading={joinRoom.isPending}>تسجيل الحضور ودخول الغرفة</Button>
            </form>
          ) : (
            <div className="space-y-4">
              {safeUrl(selectedRoom.meeting_url) && (
                <a
                  href={safeUrl(selectedRoom.meeting_url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-500"
                >
                  <Video className="h-4 w-4" />
                  فتح رابط البث المباشر (Meet / Teams)
                </a>
              )}

              <div className="space-y-2 rounded-xl border border-navy-100 bg-navy-50/30 p-4">
                <p className="text-xs font-bold text-navy-700">شات الغرفة:</p>
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {messages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-white p-2.5 text-xs shadow-xs">
                      <p className="text-navy-900">{m.body}</p>
                      <p className="mt-0.5 text-[10px] text-navy-400">{formatDateTimeAr(m.created_at)}</p>
                    </div>
                  ))}
                </div>
                {user && (
                  <form onSubmit={handleSendMsg} className="flex gap-2 pt-2">
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="اكتب رسالة أو رابط الاجتماع..."
                      className="flex-1 rounded-lg border border-navy-200 bg-white px-3 py-2 text-xs"
                    />
                    <Button type="submit" size="sm" loading={sendMessage.isPending}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الغرف...</p>
      ) : rooms.length === 0 ? (
        <EmptyState title="لا توجد غرف محاضرات متاحة حالياً" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const cover = publicMediaUrl(room.cover_path)
            return (
              <Card key={room.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  {cover && <img src={cover} alt={room.title_ar} className="aspect-video w-full rounded-xl object-cover" />}
                  <div className="flex items-center justify-between gap-2">
                    <Pill tone={room.is_paid ? 'gold' : 'approved'}>
                      {room.is_paid ? formatEgp(room.approved_price_egp || room.requested_price_egp) : 'مجانية'}
                    </Pill>
                    {(!room.is_active || room.price_status !== 'approved') && (
                      <StatusBadge
                        status={room.price_status === 'rejected' ? 'rejected' : 'pending'}
                        label={
                          room.price_status !== 'approved'
                            ? room.price_status === 'rejected'
                              ? 'مرفوضة'
                              : 'بانتظار اعتماد الإدارة'
                            : 'مغلقة'
                        }
                      />
                    )}
                  </div>
                  <h3 className="text-base font-bold text-navy-950">{room.title_ar}</h3>
                  {room.description_ar && <p className="text-xs text-navy-600">{room.description_ar}</p>}
                </div>
                <Button size="sm" variant="primary" onClick={() => { setSelectedRoom(room); setJoined(false) }}>
                  دخول الغرفة
                </Button>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
