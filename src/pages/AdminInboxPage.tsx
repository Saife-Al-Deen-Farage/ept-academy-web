import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Inbox, Mail, Phone, Send, User } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/features/auth/useAuth'
import {
  useAdminSupportInbox,
  useMarkSupportReadByAdmin,
  useSendAdminSupportReply,
} from '@/features/support/useSupportMessages'
import { formatDateTimeAr } from '@/lib/utils'
import type { AdminSupportInboxRow } from '@/types/db'

interface StudentThread {
  studentId: string
  studentName: string
  studentEmail: string
  studentPhone: string
  messages: AdminSupportInboxRow[]
  unreadCount: number
  lastMessageAt: string
  lastBody: string
}

export function AdminInboxPage() {
  const { user, isAdmin } = useAuth()
  const { data: rows = [], isLoading } = useAdminSupportInbox(isAdmin)
  const sendReply = useSendAdminSupportReply()
  const markRead = useMarkSupportReadByAdmin()

  const [selectedStudentId, setSelectedStudentId] = useState<string>('')
  const [replyText, setReplyText] = useState('')
  const [search, setSearch] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  const threads = useMemo<StudentThread[]>(() => {
    const map = new Map<string, StudentThread>()
    for (const r of rows) {
      let t = map.get(r.student_id)
      if (!t) {
        t = {
          studentId: r.student_id,
          studentName: r.student_name || 'طالب',
          studentEmail: r.student_email || '',
          studentPhone: r.student_phone || '',
          messages: [],
          unreadCount: 0,
          lastMessageAt: r.created_at,
          lastBody: r.body,
        }
        map.set(r.student_id, t)
      }
      t.messages.push(r)
      if (r.sender_role === 'student' && !r.is_read_by_admin) {
        t.unreadCount += 1
      }
      t.lastMessageAt = r.created_at
      t.lastBody = r.body
      if (r.student_name) t.studentName = r.student_name
      if (r.student_email) t.studentEmail = r.student_email
      if (r.student_phone) t.studentPhone = r.student_phone
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.unreadCount > 0 && b.unreadCount === 0) return -1
      if (b.unreadCount > 0 && a.unreadCount === 0) return 1
      return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
    })
  }, [rows])

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return threads
    return threads.filter(
      (t) =>
        t.studentName.toLowerCase().includes(q) ||
        t.studentEmail.toLowerCase().includes(q) ||
        t.studentPhone.toLowerCase().includes(q),
    )
  }, [threads, search])

  const activeThread = useMemo(
    () => threads.find((t) => t.studentId === selectedStudentId) ?? threads[0] ?? null,
    [threads, selectedStudentId],
  )

  useEffect(() => {
    if (activeThread && activeThread.unreadCount > 0 && !markRead.isPending) {
      markRead.mutate(activeThread.studentId)
    }
  }, [activeThread?.studentId, activeThread?.unreadCount])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeThread?.messages.length])

  async function handleSendReply(e: FormEvent) {
    e.preventDefault()
    if (!user || !activeThread || !replyText.trim()) return
    const body = replyText.trim()
    setReplyText('')
    await sendReply.mutateAsync({
      adminId: user.id,
      studentId: activeThread.studentId,
      body,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
            <Inbox className="h-6 w-6 text-gold-600" />
            صندوق رسائل الطلاب (الإنبوكس)
          </h1>
          <p className="text-xs text-navy-500">
            استقبل رسائل الطلاب واستفساراتهم مباشرةً، وشاهد بيانات كل طالب ورد عليه فوراً.
          </p>
        </div>
        <ButtonLink to="/admin" size="sm" variant="outline">
          العودة للوحة التحكم
        </ButtonLink>
      </div>

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الرسائل...</p>
      ) : threads.length === 0 ? (
        <EmptyState title="لا توجد رسائل في الإنبوكس بعد" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          {/* Threads List */}
          <Card className="space-y-3 p-3.5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو الإيميل أو الهاتف..."
              className="h-9 w-full rounded-xl border border-navy-200 bg-navy-50/40 px-3 text-xs text-navy-900 outline-none focus:border-gold-400"
            />
            <div className="max-h-[65vh] space-y-2 overflow-y-auto pr-0.5">
              {filteredThreads.map((t) => {
                const isActive = activeThread?.studentId === t.studentId
                return (
                  <button
                    key={t.studentId}
                    type="button"
                    onClick={() => setSelectedStudentId(t.studentId)}
                    className={`w-full rounded-2xl border p-3 text-right transition ${
                      isActive
                        ? 'border-gold-400 bg-navy-900 text-white shadow-sm'
                        : t.unreadCount > 0
                          ? 'border-rose-200 bg-rose-50/60 text-navy-900 hover:bg-rose-50'
                          : 'border-navy-100 bg-white text-navy-900 hover:bg-navy-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold">{t.studentName}</p>
                      {t.unreadCount > 0 && (
                        <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {t.unreadCount} جديد
                        </span>
                      )}
                    </div>
                    {t.studentEmail && (
                      <p className={`mt-0.5 truncate text-[11px] ${isActive ? 'text-navy-200' : 'text-navy-500'}`} dir="ltr">
                        {t.studentEmail}
                      </p>
                    )}
                    {t.studentPhone && (
                      <p className={`text-[11px] ${isActive ? 'text-gold-300' : 'text-navy-600'}`} dir="ltr">
                        {t.studentPhone}
                      </p>
                    )}
                    <p className={`mt-1.5 line-clamp-1 text-[11px] ${isActive ? 'text-navy-100' : 'text-navy-700'}`}>
                      {t.lastBody}
                    </p>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* Active Conversation */}
          {activeThread && (
            <Card className="flex h-[70vh] flex-col overflow-hidden p-0">
              <div className="border-b border-navy-100 bg-navy-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-navy-950">
                      <User className="h-4 w-4 text-gold-600" />
                      <h2 className="text-base font-bold">{activeThread.studentName}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-navy-600">
                      {activeThread.studentEmail && (
                        <a href={`mailto:${activeThread.studentEmail}`} className="inline-flex items-center gap-1 hover:text-navy-900" dir="ltr">
                          <Mail className="h-3.5 w-3.5 text-navy-400" />
                          {activeThread.studentEmail}
                        </a>
                      )}
                      {activeThread.studentPhone && (
                        <a href={`tel:${activeThread.studentPhone}`} className="inline-flex items-center gap-1 hover:text-navy-900" dir="ltr">
                          <Phone className="h-3.5 w-3.5 text-navy-400" />
                          {activeThread.studentPhone}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-white p-4">
                {activeThread.messages.map((m) => {
                  const isAdminMsg = m.sender_role === 'admin'
                  return (
                    <div key={m.id} className={`flex flex-col ${isAdminMsg ? 'items-start' : 'items-end'}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-sm ${
                          isAdminMsg
                            ? 'bg-navy-900 text-white'
                            : 'border border-navy-100 bg-navy-50 text-navy-950'
                        }`}
                      >
                        <p className={`mb-0.5 text-[10px] font-bold ${isAdminMsg ? 'text-gold-300' : 'text-navy-500'}`}>
                          {isAdminMsg ? 'أنت (الإدارة)' : activeThread.studentName}
                        </p>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-navy-400">
                        {formatDateTimeAr(m.created_at)}
                      </span>
                    </div>
                  )
                })}
                <div ref={endRef} />
              </div>

              <form onSubmit={handleSendReply} className="flex items-center gap-2 border-t border-navy-100 bg-navy-50/40 p-3">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`اكتب ردك إلى ${activeThread.studentName}...`}
                  className="h-10 flex-1 rounded-xl border border-navy-200 bg-white px-3.5 text-xs text-navy-900 outline-none focus:border-gold-400"
                />
                <Button type="submit" size="sm" variant="gold" loading={sendReply.isPending}>
                  <Send className="h-4 w-4" />
                  إرسال الرد
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
