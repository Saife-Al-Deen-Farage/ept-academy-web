import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageSquare, Send, ShieldCheck, X } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import {
  useMarkSupportReadByStudent,
  useMySupportMessages,
  useSendStudentSupportMessage,
} from '@/features/support/useSupportMessages'
import { formatDateTimeAr } from '@/lib/utils'

export function StudentSupportWidget() {
  const { user, isAdmin } = useAuth()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  const enabled = Boolean(user && !isAdmin)
  const { data: messages = [] } = useMySupportMessages(user?.id, enabled)
  const sendMessage = useSendStudentSupportMessage()
  const markRead = useMarkSupportReadByStudent()

  const unreadFromAdmin = messages.filter((m) => m.sender_role === 'admin' && !m.is_read_by_student).length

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

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    if (!text.trim() || !user) return
    const body = text.trim()
    setText('')
    await sendMessage.mutateAsync({
      studentId: user.id,
      studentEmail: user.email || '',
      body,
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="تواصل مع الإدارة"
        className="fixed bottom-20 right-5 z-40 flex h-11 items-center gap-2 rounded-full border border-gold-300 bg-white px-4 text-xs font-bold text-navy-900 shadow-lift transition-transform hover:scale-105 hover:bg-gold-50 print:hidden"
      >
        <MessageSquare className="h-4 w-4 text-gold-600" />
        <span>تواصل مع الأدمن</span>
        {unreadFromAdmin > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-extrabold text-white">
            {unreadFromAdmin}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-32 right-4 left-4 z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-3xl border border-navy-200 bg-white shadow-lift sm:left-auto sm:w-96 print:hidden">
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-gold-400" />
              <div>
                <p className="text-sm font-bold">التواصل المباشر مع الإدارة</p>
                <p className="text-[11px] text-navy-200">رسالتك تصل لصندوق الأدمن مباشرةً وسيتم الرد عليك هنا</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-navy-200 hover:bg-navy-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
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
                        <p className="mb-0.5 text-[10px] font-bold text-gold-700">رد الإدارة</p>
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
      )}
    </>
  )
}
