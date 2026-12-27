import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bell, MessageSquare, Send, ShieldCheck, X } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import {
  useMarkSupportReadByStudent,
  useMySupportMessages,
  useSendStudentSupportMessage,
} from '@/features/support/useSupportMessages'
import { formatDateTimeAr, getErrorMessage } from '@/lib/utils'
import { showSystemNotification, subscribeToWebPush } from '@/lib/pushNotify'

interface StudentSupportWidgetProps {
  controlledOpen?: boolean
  onOpenChange?: (open: boolean) => void
  hideTrigger?: boolean
  hideBanner?: boolean
}

export function StudentSupportWidget({
  controlledOpen,
  onOpenChange,
  hideTrigger = false,
  hideBanner = false,
}: StudentSupportWidgetProps = {}) {
  const { user, isAdmin, isLoading } = useAuth()
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setOpen = (value: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof value === 'function' ? value(open) : value
    if (controlledOpen === undefined) setInternalOpen(next)
    onOpenChange?.(next)
  }
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [text, setText] = useState('')
  const [sendError, setSendError] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)
  const lastNotifiedIdRef = useRef<string | null>(null)

  const enabled = !isLoading && Boolean(user && !isAdmin)
  const { data: messages = [] } = useMySupportMessages(user?.id, enabled)
  const sendMessage = useSendStudentSupportMessage()
  const markRead = useMarkSupportReadByStudent()

  const unreadMsgs = messages.filter((m) => m.sender_role === 'admin' && !m.is_read_by_student)
  const unreadFromAdmin = unreadMsgs.length
  const latestUnread = unreadMsgs[unreadMsgs.length - 1] ?? null

  useEffect(() => {
    if (unreadFromAdmin > 0) {
      setBannerDismissed(false)
      if (
        latestUnread &&
        latestUnread.id !== lastNotifiedIdRef.current
      ) {
        lastNotifiedIdRef.current = latestUnread.id
        void showSystemNotification(
          'رسالة جديدة من إدارة أكاديمية EPT',
          latestUnread.body,
          `ept-support-${latestUnread.id}`,
        )
      }
    }
  }, [unreadFromAdmin, latestUnread?.id, latestUnread?.body])

  useEffect(() => {
    if (open && user?.id && unreadFromAdmin > 0 && !markRead.isPending) {
      markRead.mutate(user.id)
    }
  }, [open, user?.id, unreadFromAdmin])

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [open, messages.length])

  if (!enabled || !user) return null

  async function requestDeviceNotifications() {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      const res = await Notification.requestPermission().catch(() => 'default' as NotificationPermission)
      if (res === 'granted' && user?.id) {
        await subscribeToWebPush(user.id)
      }
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    if (!text.trim() || !user) return
    const body = text.trim()
    setSendError('')
    try {
      await sendMessage.mutateAsync({
        studentId: user.id,
        studentEmail: user.email || '',
        body,
      })
      setText('')
    } catch (err) {
      setSendError(getErrorMessage(err, 'تعذر إرسال الرسالة، حاول مرة أخرى.'))
    }
  }

  const canAskNotification =
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default'

  return (
    <>
      {/* In-App & Website Notification Banner when Admin sends a message */}
      {!hideBanner && !open && unreadFromAdmin > 0 && !bannerDismissed && latestUnread && (
        <div className="fixed top-20 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border-2 border-gold-400 bg-navy-950 p-3.5 text-white shadow-2xl print:hidden">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex flex-1 items-start gap-2.5 text-right"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold-400 text-navy-950">
                <Bell className="h-4 w-4 animate-bounce" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-gold-300">
                  لديك {unreadFromAdmin} رسالة جديدة من الإدارة
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-white">{latestUnread.body}</p>
                <p className="mt-1 text-[10px] font-semibold text-gold-400 underline">اضغط هنا للرد أو عرض الرسالة</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="إغلاق التنبيه"
              className="rounded-lg p-1 text-navy-300 hover:bg-navy-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {!hideTrigger && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="تواصل مع الإدارة"
          className="fixed bottom-20 right-4 z-40 flex h-11 items-center gap-2 rounded-full border border-gold-300 bg-white px-3.5 text-xs font-bold text-navy-900 shadow-lift transition-transform hover:scale-105 hover:bg-gold-50 sm:right-5 sm:px-4 print:hidden"
        >
          <MessageSquare className="h-4 w-4 text-gold-600" />
          <span>تواصل مع الأدمن</span>
          {unreadFromAdmin > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-extrabold text-white">
              {unreadFromAdmin}
            </span>
          )}
        </button>
      )}

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-navy-950/70 backdrop-blur-xs print:hidden"
            onClick={() => setOpen(false)}
          />
          <div className="fixed bottom-24 left-4 right-4 z-50 flex max-h-[68vh] flex-col overflow-hidden rounded-3xl border-2 border-gold-400/80 bg-white shadow-[0_25px_70px_rgba(0,0,0,0.8)] ring-2 ring-gold-400/25 sm:right-auto sm:w-96 print:hidden">
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-gold-400" />
              <div>
                <p className="text-sm font-bold">التواصل المباشر مع الإدارة</p>
                <p className="text-[11px] text-navy-200">رسالتك تصل لصندوق الأدمن مباشرةً وسيتم الرد عليك هنا</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {canAskNotification && (
                <button
                  type="button"
                  onClick={requestDeviceNotifications}
                  title="تفعيل إشعارات التطبيق"
                  className="rounded-lg bg-gold-400 px-2 py-1 text-[10px] font-bold text-navy-950 hover:bg-gold-300"
                >
                  تفعيل الإشعارات
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-navy-200 hover:bg-navy-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-navy-50/40 p-3.5">
            {messages.length === 0 ? (
              <div className="rounded-2xl border border-navy-100 bg-white p-4 text-center text-xs text-navy-600">
                مرحباً بك! اكتب استفسارك أو مشكلتك هنا وستصل مباشرة إلى إدارة الأكاديمية.
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_role === 'student'
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                        isMine
                          ? 'bg-navy-900 text-white'
                          : 'border border-gold-300 bg-gold-50 text-navy-950'
                      }`}
                    >
                      {!isMine && (
                        <p className="mb-0.5 text-[10px] font-bold text-gold-700">رسالة من الإدارة</p>
                      )}
                      <p className="whitespace-pre-wrap">{m.body}</p>
                    </div>
                    <span className="mt-0.5 px-1 text-[10px] text-navy-400">
                      {formatDateTimeAr(m.created_at)}
                    </span>
                  </div>
                )
              })
            )}
            <div ref={endRef} />
          </div>

          {sendError && (
            <p className="border-t border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700">
              {sendError}
            </p>
          )}
          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-navy-100 bg-white p-2.5">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="اكتب رسالتك للأدمن..."
              className="h-9 flex-1 rounded-xl border border-navy-200 bg-navy-50/40 px-3 text-xs text-navy-900 outline-none focus:border-gold-400"
            />
            <button
              type="submit"
              disabled={!text.trim() || sendMessage.isPending}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-500 text-navy-950 transition hover:bg-gold-400 disabled:opacity-50"
              aria-label="إرسال"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
        </>
      )}
    </>
  )
}
