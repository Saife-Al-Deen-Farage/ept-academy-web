import { useEffect, useState, type FormEvent } from 'react'
import { Award, CreditCard, Download, Lock, Send, Video } from 'lucide-react'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { EmptyState } from '@/components/ui/EmptyState'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import {
  useCreateLiveRoom,
  useJoinRoom,
  useLiveRooms,
  useMyRoomTickets,
  useRequestRoomCertificate,
  useRoomAttendance,
  useRoomMessages,
  useSendRoomMessage,
  useSubmitRoomTicket,
  useUpdateLiveRoom,
} from '@/features/community/useCommunity'
import { useBankSettings } from '@/features/settings/useSettings'
import { downloadExcel } from '@/lib/csv'
import { paymentMethodLabels } from '@/lib/labels'
import { publicMediaUrl } from '@/lib/storage'
import { extractInstaPayUrl, formatDateTimeAr, formatEgp, fromDateTimeLocal, getErrorMessage, safeUrl } from '@/lib/utils'
import type { LiveRoom, PaymentMethod } from '@/types/db'

export function LiveRoomsPage() {
  const { user, profile, isAdmin, isStaff } = useAuth()
  const { data: rooms = [], isLoading } = useLiveRooms()
  const createRoom = useCreateLiveRoom()
  const joinRoom = useJoinRoom()
  const sendMessage = useSendRoomMessage()
  const updateRoom = useUpdateLiveRoom()
  const requestRoomCert = useRequestRoomCertificate()
  const [certMsg, setCertMsg] = useState('')
  const { data: myTickets = [] } = useMyRoomTickets(user?.id)
  const submitTicket = useSubmitRoomTicket()
  const { data: bank } = useBankSettings()

  const [payMethod, setPayMethod] = useState<PaymentMethod>('vodafone_cash')
  const [paySender, setPaySender] = useState('')
  const [payFile, setPayFile] = useState<File | null>(null)
  const [payDone, setPayDone] = useState(false)

  const [selectedRoom, setSelectedRoom] = useState<LiveRoom | null>(null)
  const { data: attendance = [] } = useRoomAttendance(selectedRoom?.id)
  const { data: messages = [] } = useRoomMessages(selectedRoom?.id)

  // Join attendance
  const [attendeeName, setAttendeeName] = useState(profile?.full_name ?? '')
  const [attendeePhone, setAttendeePhone] = useState(profile?.phone ?? '')
  const [joined, setJoined] = useState(false)
  const [chatText, setChatText] = useState('')
  const [roomErr, setRoomErr] = useState('')

  useEffect(() => {
    if (profile) {
      setAttendeeName((v) => v || profile.full_name || '')
      setAttendeePhone((v) => v || profile.phone || '')
    }
  }, [profile])

  // Create room (instructor / admin)
  const [titleAr, setTitleAr] = useState('')
  const [descAr, setDescAr] = useState('')
  const [meetingUrl, setMeetingUrl] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [isPaid, setIsPaid] = useState(false)
  const [requestedPrice, setRequestedPrice] = useState('0')
  const [hasCertificate, setHasCertificate] = useState(false)
  const [certFee, setCertFee] = useState('0')
  const [coverFile, setCoverFile] = useState<File | null>(null)

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setRoomErr('')
    try {
      await createRoom.mutateAsync({
        instructorId: user.id,
        departmentId: null,
        titleAr,
        descriptionAr: descAr,
        meetingUrl,
        scheduledAt: fromDateTimeLocal(scheduledAt),
        isPaid,
        requestedPriceEgp: Number(requestedPrice) || 0,
        hasCertificate,
        certificateFeeEgp: Number(certFee) || 0,
        coverFile,
        isAdmin,
      })
      setTitleAr('')
      setDescAr('')
      setMeetingUrl('')
      setScheduledAt('')
      setHasCertificate(false)
      setCertFee('0')
      setCoverFile(null)
    } catch (err) {
      setRoomErr(getErrorMessage(err, 'تعذر إنشاء الغرفة'))
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault()
    if (!selectedRoom || !user) return
    setRoomErr('')
    try {
      await joinRoom.mutateAsync({
        roomId: selectedRoom.id,
        studentId: user.id,
        name: attendeeName || profile?.full_name || 'طالب',
        phone: attendeePhone || profile?.phone || '000',
      })
      setJoined(true)
    } catch (err) {
      setRoomErr(getErrorMessage(err, 'تعذر تسجيل الحضور في الغرفة'))
    }
  }

  async function handleSendMsg(e: FormEvent) {
    e.preventDefault()
    if (!selectedRoom || !user || !chatText.trim()) return
    setRoomErr('')
    try {
      await sendMessage.mutateAsync({ roomId: selectedRoom.id, senderId: user.id, body: chatText })
      setChatText('')
    } catch (err) {
      setRoomErr(getErrorMessage(err, 'تعذر إرسال الرسالة'))
    }
  }

  function exportAttendanceExcel() {
    if (!selectedRoom) return
    downloadExcel(
      `attendance-${selectedRoom.title_ar}`,
      ['الاسم', 'رقم الهاتف', 'وقت الحضور'],
      attendance.map((a) => [a.attendee_name, a.attendee_phone, formatDateTimeAr(a.attended_at)]),
      'سجل حضور الغرفة'
    )
  }

  const canManageSelected =
    selectedRoom && (isAdmin || (user && selectedRoom.instructor_id === user.id))

  const selectedTicket = selectedRoom
    ? myTickets.find((t) => t.room_id === selectedRoom.id && t.status !== 'rejected') ?? null
    : null
  const isPaidRoomLocked =
    Boolean(selectedRoom?.is_paid) &&
    Number(selectedRoom?.approved_price_egp || selectedRoom?.requested_price_egp || 0) > 0 &&
    !canManageSelected &&
    selectedTicket?.status !== 'approved'

  async function handleBuyRoomTicket(e: FormEvent) {
    e.preventDefault()
    if (!selectedRoom || !user || !payFile) return
    setRoomErr('')
    const price = Number(selectedRoom.approved_price_egp || selectedRoom.requested_price_egp || 0)
    try {
      await submitTicket.mutateAsync({
        roomId: selectedRoom.id,
        studentId: user.id,
        amountEgp: price,
        method: payMethod,
        senderNumber: paySender,
        receiptFile: payFile,
      })
      setPayFile(null)
      setPaySender('')
      setPayDone(true)
    } catch (err) {
      setRoomErr(getErrorMessage(err, 'تعذر إرسال إيصال التذكرة'))
    }
  }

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
            <div className="flex flex-wrap items-center gap-3">
              <Checkbox label="إصدار شهادة حضور للورشة" checked={hasCertificate} onChange={(e) => setHasCertificate(e.target.checked)} />
              {hasCertificate && (
                <Input
                  label="رسوم الشهادة (ج.م — 0 للمجانية)"
                  type="number"
                  min="0"
                  className="w-48"
                  value={certFee}
                  onChange={(e) => setCertFee(e.target.value)}
                  dir="ltr"
                />
              )}
            </div>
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

          {isPaidRoomLocked ? (
            <div className="space-y-4 rounded-2xl border-2 border-gold-300 bg-gold-50/50 p-5">
              <div className="flex items-center gap-2 text-navy-950 font-bold">
                <Lock className="h-5 w-5 text-gold-600" />
                <span>
                  هذه محاضرة مدفوعة — قيمة التذكرة:{' '}
                  {formatEgp(selectedRoom.approved_price_egp || selectedRoom.requested_price_egp)}
                </span>
              </div>
              {!user ? (
                <div className="space-y-2 text-xs text-navy-700">
                  <p>يرجى تسجيل الدخول أولاً لسداد قيمة التذكرة والدخول للغرفة.</p>
                  <ButtonLink to="/signin" size="sm" variant="gold">تسجيل الدخول</ButtonLink>
                </div>
              ) : selectedTicket?.status === 'pending' || payDone ? (
                <p className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
                  تم إرسال إيصال السداد! طلبك قيد مراجعة إدارة الأكاديمية وسيفتح لك رابط الغرفة فور الاعتماد.
                </p>
              ) : (
                <form onSubmit={handleBuyRoomTicket} className="space-y-3">
                  <div className="space-y-1 rounded-xl bg-white p-3 text-xs text-navy-800">
                    <p className="font-bold text-navy-900">بيانات التحويل عبر منصة الأكاديمية:</p>
                    <p>
                      رقم الهاتف / فودافون كاش للتحويل:{' '}
                      <strong dir="ltr">{bank?.vodafone_cash || '01003164911'}</strong>
                    </p>
                    {bank?.instapay && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span>إنستاباي:</span>
                        {extractInstaPayUrl(bank.instapay) ? (
                          <a
                            href={extractInstaPayUrl(bank.instapay)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#6D28D9] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
                          >
                            الدفع عبر تطبيق InstaPay ↗
                          </a>
                        ) : (
                          <strong dir="ltr">{bank.instapay}</strong>
                        )}
                      </div>
                    )}
                    {bank?.bank_name && (
                      <p>البنك: {bank.bank_name} — {bank.account_number}</p>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      label="طريقة الدفع"
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      options={Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label }))}
                    />
                    <Input
                      label="الرقم المحول منه"
                      type="tel"
                      maxLength={20}
                      value={paySender}
                      onChange={(e) => setPaySender(e.target.value)}
                      dir="ltr"
                    />
                  </div>
                  <FileInput
                    label="صورة إيصال التحويل *"
                    required
                    accept="image/*,application/pdf"
                    file={payFile}
                    onChange={setPayFile}
                  />
                  <Button type="submit" variant="gold" loading={submitTicket.isPending}>
                    <CreditCard className="h-4 w-4" />
                    إرسال إيصال التذكرة للاعتماد
                  </Button>
                </form>
              )}
            </div>
          ) : !joined && !canManageSelected ? (
            !user ? (
              <div className="space-y-2 rounded-xl bg-navy-50/70 p-4 text-xs text-navy-700">
                <p className="font-bold text-navy-900">يرجى تسجيل الدخول لتسجيل حضورك ودخول الغرفة وشات البث:</p>
                <ButtonLink to="/signin" size="sm" variant="gold">تسجيل الدخول</ButtonLink>
              </div>
            ) : (
            <form onSubmit={handleJoin} className="grid gap-3 rounded-xl bg-navy-50/70 p-4 sm:grid-cols-3 items-end">
              <Input label="الاسم الكامل" required value={attendeeName} onChange={(e) => setAttendeeName(e.target.value)} />
              <Input label="رقم الهاتف" required value={attendeePhone} onChange={(e) => setAttendeePhone(e.target.value)} dir="ltr" />
              <Button type="submit" variant="primary" loading={joinRoom.isPending}>تسجيل الحضور ودخول الغرفة</Button>
            </form>
            )
          ) : (
            <div className="space-y-4">
              {roomErr && <p className="rounded-xl bg-rose-50 p-2.5 text-xs font-bold text-rose-700">{roomErr}</p>}
              <div className="flex flex-wrap items-center gap-3">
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
                {selectedRoom.has_certificate && selectedRoom.certificate_approved && user && (
                  <Button
                    type="button"
                    size="sm"
                    variant="gold"
                    loading={requestRoomCert.isPending}
                    onClick={async () => {
                      setCertMsg('')
                      try {
                        await requestRoomCert.mutateAsync({
                          room: selectedRoom,
                          studentId: user.id,
                          holderName: profile?.full_name || user.email || 'طالب',
                        })
                        setCertMsg(
                          selectedRoom.certificate_fee_egp > 0
                            ? 'تم تسجيل طلب الشهادة! يمكنك سداد رسومها من حسابك (شهاداتي).'
                            : 'تم إصدار شهادة الحضور المجانية! يمكنك تحميلها الآن من قسم شهاداتي.',
                        )
                      } catch (err) {
                        setCertMsg(err instanceof Error ? err.message : 'تعذر طلب الشهادة')
                      }
                    }}
                  >
                    <Award className="h-4 w-4" />
                    طلب شهادة حضور ({selectedRoom.certificate_fee_egp > 0 ? formatEgp(selectedRoom.certificate_fee_egp) : 'مجانية'})
                  </Button>
                )}
                {canManageSelected && selectedRoom.has_certificate && !selectedRoom.certificate_approved && (
                  <span className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 border border-amber-200">
                    شهادة الورشة بانتظار اعتماد وتصميم الإدارة
                  </span>
                )}
              </div>
              {certMsg && <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">{certMsg}</p>}

              <div className="space-y-2 rounded-xl border border-navy-100 bg-navy-50/30 p-4">
                <p className="text-xs font-bold text-navy-700">شات الغرفة:</p>
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {messages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-white p-2.5 text-xs shadow-xs">
                      <p className="text-navy-900 whitespace-pre-wrap break-words">
                        {m.body.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
                          /^https?:\/\//.test(part) ? (
                            <a
                              key={i}
                              href={part}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-gold-700 underline hover:text-gold-600"
                              dir="ltr"
                            >
                              {part}
                            </a>
                          ) : (
                            part
                          ),
                        )}
                      </p>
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

      {(() => {
        const visibleRooms = rooms.filter((r) => {
          const canSeePrivate =
            !r.is_members_only ||
            isAdmin ||
            (user && (r.instructor_id === user.id || r.allowed_member_ids?.includes(user.id)))
          if (!canSeePrivate) return false
          return (r.is_active && r.price_status === 'approved') || isAdmin || (user && r.instructor_id === user.id)
        })
        if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل الغرف...</p>
        if (visibleRooms.length === 0) return <EmptyState title="لا توجد غرف محاضرات متاحة حالياً" />
        return (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRooms.map((room) => {
              const cover = publicMediaUrl(room.cover_path)
              return (
                <Card key={room.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    {cover && <img src={cover} alt={room.title_ar} className="max-h-56 w-full rounded-xl bg-navy-950/5 object-contain" />}
                    <div className="flex items-center justify-between gap-2">
                      <Pill tone={room.is_paid ? 'gold' : 'approved'}>
                        {room.is_paid ? formatEgp(room.approved_price_egp || room.requested_price_egp) : 'مجانية'}
                      </Pill>
                      {(!room.is_active || room.price_status !== 'approved') && (
                        <StatusBadge
                          status={room.price_status === 'rejected' ? 'rejected' : 'pending'}
                          label={
                            room.price_status === 'rejected'
                              ? 'مرفوضة'
                              : 'قيد المراجعة — بانتظار اعتماد الإدارة'
                          }
                        />
                      )}
                    </div>
                    <h3 className="text-base font-bold text-navy-950">{room.title_ar}</h3>
                    {room.description_ar && <p className="text-xs text-navy-600">{room.description_ar}</p>}
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setSelectedRoom(room)
                      setJoined(false)
                      setPayDone(false)
                      setCertMsg('')
                      setRoomErr('')
                    }}
                  >
                    دخول الغرفة
                  </Button>
                </Card>
              )
            })}
          </div>
        )
      })()}
    </div>
  )
}
