import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Download, Inbox, Mail, Megaphone, MessageSquare, Phone, Send, User, UserPlus, Users, X } from 'lucide-react'
import { AdminAiCrmSection } from '@/components/AdminAiCrmSection'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useAllNoticesAdmin, useCreateNotice, useDeleteNotice, useUpdateNotice } from '@/features/notices/useNotices'
import { useAllProfiles } from '@/features/profile/useProfile'
import {
  useAdminSupportInbox,
  useMarkSupportReadByAdmin,
  useSendAdminSupportReply,
  useSendBulkSupportMessage,
} from '@/features/support/useSupportMessages'
import { downloadCsv } from '@/lib/csv'
import { supabase } from '@/lib/supabase'
import { formatDateTimeAr, whatsappLink } from '@/lib/utils'
import type { AdminSupportInboxRow, Lead } from '@/types/db'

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
  const { data: profiles = [] } = useAllProfiles()
  const sendReply = useSendAdminSupportReply()
  const sendBulk = useSendBulkSupportMessage()
  const createNotice = useCreateNotice()
  const { data: activeNotices = [] } = useAllNoticesAdmin()
  const updateNotice = useUpdateNotice()
  const deleteNotice = useDeleteNotice()
  const markRead = useMarkSupportReadByAdmin()
  const queryClient = useQueryClient()

  const { data: leads = [] } = useQuery({
    queryKey: ['admin', 'leads'],
    enabled: isAdmin,
    queryFn: async (): Promise<Lead[]> => {
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) throw error
      return data as Lead[]
    },
  })

  const updateLeadStatus = useMutation({
    mutationFn: async (params: { id: string; status: string }) => {
      const { error } = await supabase.from('leads').update({ status: params.status }).eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'leads'] }),
  })

  const deleteLead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('leads').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'leads'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'new-leads-count'] })
    },
  })

  const [selectedStudentId, setSelectedStudentId] = useState<string>('')
  const [replyText, setReplyText] = useState('')
  const [search, setSearch] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  // Start chat with any user modal
  const [pickerOpen, setPickerOpen] = useState(false)
  const [userSearch, setUserSearch] = useState('')

  // Bulk / targeted broadcast modal
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkTarget, setBulkTarget] = useState<'all' | 'students' | 'instructors' | 'custom'>('all')
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([])
  const [bulkSearch, setBulkSearch] = useState('')
  const [bulkTitle, setBulkTitle] = useState('')
  const [bulkBody, setBulkBody] = useState('')
  const [publishAsTopBanner, setPublishAsTopBanner] = useState(true)
  const [bannerDurationMode, setBannerDurationMode] = useState<'timer' | 'pinned'>('timer')
  const [bannerHours, setBannerHours] = useState('48')
  const [editBannerHoursMap, setEditBannerHoursMap] = useState<Record<string, string>>({})

  // Bulk email exporter state
  const [emailRoleFilter, setEmailRoleFilter] = useState<'all' | 'student' | 'instructor'>('all')
  const [emailOrder, setEmailOrder] = useState<'asc' | 'desc'>('asc')
  const [emailsCopied, setEmailsCopied] = useState<'lines' | 'csv' | null>(null)

  const { data: exportedEmails = [] } = useQuery({
    queryKey: ['admin', 'users-emails'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_admin_users_emails')
      if (error) throw error
      return (data ?? []) as Array<{
        id: string
        full_name: string
        email: string
        phone: string
        role: string
        created_at: string
      }>
    },
  })

  const orderedEmailUsers = useMemo(() => {
    const filtered = exportedEmails.filter((u) => {
      if (!u.email || !u.email.includes('@')) return false
      if (emailRoleFilter === 'all') return true
      return u.role === emailRoleFilter
    })
    return [...filtered].sort((a, b) => {
      const tA = new Date(a.created_at).getTime()
      const tB = new Date(b.created_at).getTime()
      return emailOrder === 'asc' ? tA - tB : tB - tA
    })
  }, [exportedEmails, emailRoleFilter, emailOrder])
  const [bannerOnly, setBannerOnly] = useState(false)
  const [bulkDoneMsg, setBulkDoneMsg] = useState('')

  const nonAdminUsers = useMemo(() => profiles.filter((p) => p.role !== 'admin'), [profiles])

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

    // If admin picked a user with no prior messages, include a virtual thread for them
    if (selectedStudentId && !map.has(selectedStudentId)) {
      const picked = profiles.find((p) => p.id === selectedStudentId)
      if (picked) {
        map.set(picked.id, {
          studentId: picked.id,
          studentName: picked.full_name || 'مستخدم',
          studentEmail: '',
          studentPhone: picked.phone || '',
          messages: [],
          unreadCount: 0,
          lastMessageAt: new Date().toISOString(),
          lastBody: 'محادثة جديدة',
        })
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.unreadCount > 0 && b.unreadCount === 0) return -1
      if (b.unreadCount > 0 && a.unreadCount === 0) return 1
      return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
    })
  }, [rows, selectedStudentId, profiles])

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
    if (selectedStudentId && activeThread && activeThread.studentId === selectedStudentId && activeThread.unreadCount > 0 && !markRead.isPending) {
      markRead.mutate(activeThread.studentId)
    }
  }, [selectedStudentId, activeThread?.studentId, activeThread?.unreadCount])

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

  async function handleSendBulk(e: FormEvent) {
    e.preventDefault()
    if (!bulkBody.trim()) return

    if (publishAsTopBanner || bannerOnly) {
      const endsAt =
        bannerDurationMode === 'pinned'
          ? null
          : new Date(Date.now() + Math.max(1, Number(bannerHours) || 48) * 3600 * 1000).toISOString()
      await createNotice.mutateAsync({
        title_ar: bulkTitle.trim() || 'إعلان وإشعار هام من الإدارة',
        body_ar: bulkBody.trim(),
        whatsapp_group_url: '',
        target_kind: 'all',
        target_course_id: null,
        target_occupation: null,
        target_stage: null,
        target_grade: null,
        ends_at: endsAt,
        created_by: user?.id ?? null,
      })
    }

    let sentCount = 0
    if (!bannerOnly) {
      let targetIds: string[] = []
      if (bulkTarget === 'all') targetIds = nonAdminUsers.map((u) => u.id)
      else if (bulkTarget === 'students') targetIds = nonAdminUsers.filter((u) => u.role === 'student').map((u) => u.id)
      else if (bulkTarget === 'instructors') targetIds = nonAdminUsers.filter((u) => u.role === 'instructor').map((u) => u.id)
      else targetIds = bulkSelectedIds

      if (targetIds.length === 0 && !publishAsTopBanner) return
      if (targetIds.length > 0) {
        sentCount = await sendBulk.mutateAsync({ studentIds: targetIds, body: bulkBody })
      }
    }

    setBulkTitle('')
    setBulkBody('')
    setBulkSelectedIds([])
    setBulkDoneMsg(
      bannerOnly
        ? 'تم نشر الإعلان الجماعي أعلى الموقع وفي بوت الذكاء الاصطناعي ✓'
        : `تم إرسال الرسالة إلى ${sentCount} مستخدم${publishAsTopBanner ? ' + نشرها كإعلان جماعي أعلى الموقع وفي البوت' : ''} ✓`,
    )
    setTimeout(() => {
      setBulkDoneMsg('')
      setBulkOpen(false)
    }, 2400)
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
            ابدأ محادثة مع أي مستخدم، أو أرسل رسالة جماعية/محددة تصل بإشعار على الموقع والتطبيق.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" onClick={() => setPickerOpen(true)}>
            <UserPlus className="h-4 w-4" />
            بدء محادثة مع مستخدم
          </Button>
          <Button size="sm" variant="gold" onClick={() => setBulkOpen(true)}>
            <Megaphone className="h-4 w-4" />
            رسالة جماعية / محددة
          </Button>
          <ButtonLink to="/admin" size="sm" variant="outline">
            لوحة التحكم
          </ButtonLink>
        </div>
      </div>

      {activeNotices.length > 0 && (
        <CollapsibleSection
          title="الإعلانات والتنبيهات المنشورة (تثبيت دائم / حذف)"
          subtitle="تحكم في الإعلانات الظاهرة أعلى الموقع وفي البوت: ثبّتها دائماً أو احذفها في أي وقت"
          badge={`${activeNotices.length}`}
          icon={<Megaphone className="h-5 w-5" />}
          defaultOpen={false}
        >
          <div className="space-y-2">
            {activeNotices.map((n) => {
              const isExpired = Boolean(n.ends_at && new Date(n.ends_at).getTime() <= Date.now())
              return (
                <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-white p-3 text-xs">
                  <div>
                    <p className="font-bold text-navy-950">{n.title_ar}</p>
                    <p className="text-navy-500">
                      {!n.ends_at ? 'مثبّت دائم ✓' : isExpired ? 'منتهي ومخفي تلقائياً' : `تايمر ينتهي: ${formatDateTimeAr(n.ends_at)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      dir="ltr"
                      placeholder="ساعات"
                      value={editBannerHoursMap[n.id] ?? ''}
                      onChange={(e) => setEditBannerHoursMap((m) => ({ ...m, [n.id]: e.target.value }))}
                      className="h-8 w-20 rounded-lg border border-navy-200 px-2 text-xs font-bold text-navy-900"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!editBannerHoursMap[n.id] || Number(editBannerHoursMap[n.id]) <= 0}
                      loading={updateNotice.isPending}
                      onClick={() => {
                        const hrs = Number(editBannerHoursMap[n.id])
                        if (!hrs || hrs <= 0) return
                        updateNotice.mutate({
                          id: n.id,
                          updates: { ends_at: new Date(Date.now() + hrs * 3600 * 1000).toISOString() },
                        })
                        setEditBannerHoursMap((m) => ({ ...m, [n.id]: '' }))
                      }}
                    >
                      ضبط الساعات
                    </Button>
                    {n.ends_at && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={updateNotice.isPending}
                          onClick={() =>
                            updateNotice.mutate({
                              id: n.id,
                              updates: {
                                ends_at: new Date(
                                  Math.max(Date.now(), new Date(n.ends_at!).getTime()) + 6 * 3600 * 1000,
                                ).toISOString(),
                              },
                            })
                          }
                        >
                          +6س
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={updateNotice.isPending}
                          onClick={() =>
                            updateNotice.mutate({
                              id: n.id,
                              updates: {
                                ends_at: new Date(
                                  Math.max(Date.now() + 3600 * 1000, new Date(n.ends_at!).getTime() - 6 * 3600 * 1000),
                                ).toISOString(),
                              },
                            })
                          }
                        >
                          -6س
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      loading={updateNotice.isPending}
                      onClick={() =>
                        updateNotice.mutate({
                          id: n.id,
                          updates: {
                            ends_at: n.ends_at ? null : new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
                          },
                        })
                      }
                    >
                      {n.ends_at ? 'تثبيت دائم' : 'تحويل لمؤقت 24س'}
                    </Button>
                    <Button size="sm" variant="danger" loading={deleteNotice.isPending} onClick={() => deleteNotice.mutate(n.id)}>
                      حذف
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </CollapsibleSection>
      )}

      <AdminAiCrmSection
        onOpenStudentChat={(studentId) => {
          setSelectedStudentId(studentId)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />

      <div id="export-emails">
      <CollapsibleSection
        title="استخراج وتصدير الإيميلات بالترتيب (Gmail / Google Play Console)"
        subtitle="نسخ جميع إيميلات المستخدمين مرة واحدة بالترتيب أو بصيغة Google Play أو تحميلها كملف Excel/CSV"
        badge={`${orderedEmailUsers.length} إيميل`}
        icon={<Mail className="h-5 w-5" />}
        defaultOpen={typeof window !== 'undefined' && window.location.hash === '#export-emails'}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={emailRoleFilter}
                onChange={(e) => setEmailRoleFilter(e.target.value as 'all' | 'student' | 'instructor')}
                className="h-9 rounded-xl border border-navy-200 bg-white px-3 text-xs font-bold text-navy-900"
              >
                <option value="all">كل المستخدمين ({exportedEmails.length})</option>
                <option value="student">الطلاب فقط</option>
                <option value="instructor">المدربين فقط</option>
              </select>

              <select
                value={emailOrder}
                onChange={(e) => setEmailOrder(e.target.value as 'asc' | 'desc')}
                className="h-9 rounded-xl border border-navy-200 bg-white px-3 text-xs font-bold text-navy-900"
              >
                <option value="asc">من أول مسجّل للأحدث</option>
                <option value="desc">من الأحدث للأقدم</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="gold"
                disabled={orderedEmailUsers.length === 0}
                onClick={() => {
                  const list = orderedEmailUsers.map((u) => u.email).join('\n')
                  navigator.clipboard.writeText(list)
                  setEmailsCopied('lines')
                  setTimeout(() => setEmailsCopied(null), 2500)
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                {emailsCopied === 'lines' ? `تم نسخ ${orderedEmailUsers.length} إيميل ✓` : 'نسخ كل الإيميلات (سطر/إيميل)'}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={orderedEmailUsers.length === 0}
                onClick={() => {
                  const list = orderedEmailUsers.map((u) => u.email).join(', ')
                  navigator.clipboard.writeText(list)
                  setEmailsCopied('csv')
                  setTimeout(() => setEmailsCopied(null), 2500)
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                {emailsCopied === 'csv' ? `تم نسخ ${orderedEmailUsers.length} إيميل لـ Google Play ✓` : 'نسخ لـ Google Play Console (,)'}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={orderedEmailUsers.length === 0}
                onClick={() => {
                  downloadCsv(
                    'ept-academy-emails.csv',
                    ['الترتيب', 'الاسم', 'الإيميل', 'الهاتف', 'الدور', 'تاريخ التسجيل'],
                    orderedEmailUsers.map((u, idx) => [
                      idx + 1,
                      u.full_name,
                      u.email,
                      u.phone,
                      u.role === 'instructor' ? 'مدرب' : 'طالب',
                      formatDateTimeAr(u.created_at),
                    ]),
                  )
                }}
              >
                <Download className="h-3.5 w-3.5" />
                تحميل CSV / Excel
              </Button>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-2xl border border-navy-100 bg-white p-3 text-xs">
            {orderedEmailUsers.length === 0 ? (
              <p className="text-navy-500">لا توجد إيميلات مطابقة.</p>
            ) : (
              <ol className="space-y-1.5">
                {orderedEmailUsers.map((u, idx) => (
                  <li
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-b border-navy-50 px-2 py-1.5 last:border-b-0"
                  >
                      <span className="font-semibold text-navy-900">
                        {idx + 1}. {u.full_name}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-navy-600" dir="ltr">
                          {u.email}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(u.id)}
                          className="rounded-lg border border-navy-200 bg-navy-50 px-2 py-0.5 text-[11px] font-bold text-navy-800 hover:bg-navy-100"
                        >
                          دردشة
                        </button>
                        {u.phone && (
                          <>
                            {whatsappLink(u.phone) && (
                              <a
                                href={whatsappLink(u.phone)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                              >
                                واتساب
                              </a>
                            )}
                            <a
                              href={`tel:${u.phone}`}
                              className="rounded-lg border border-navy-200 bg-white px-2 py-0.5 text-[11px] font-bold text-navy-800 hover:bg-navy-50"
                            >
                              اتصال
                            </a>
                          </>
                        )}
                      </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </CollapsibleSection>
      </div>

      <CollapsibleSection
        title="عملاء واستفسارات صفحات الهبوط (دبلومة الأطفال)"
        subtitle="بيانات أولياء الأمور المسجلة من صفحة /kids-coding لمتابعتهم وتحويلهم لاشتراكات"
        urgentCount={leads.filter((l) => l.status === 'new').length}
        badge={`${leads.length} إجمالي`}
        icon={<Users className="h-5 w-5" />}
        defaultOpen={false}
      >
        {leads.length === 0 ? (
          <p className="text-xs text-navy-500">لا توجد استفسارات مسجلة بعد.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {leads.map((lead) => (
              <div key={lead.id} className="space-y-2 rounded-2xl border border-navy-100 bg-white p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-950">{lead.parent_name}</p>
                    <p className="text-navy-500" dir="ltr">{lead.phone}</p>
                  </div>
                  <select
                    value={lead.status}
                    onChange={(e) => updateLeadStatus.mutate({ id: lead.id, status: e.target.value })}
                    className="rounded-lg border border-navy-200 bg-navy-50 px-2 py-1 text-[11px] font-bold text-navy-900"
                  >
                    <option value="new">جديد</option>
                    <option value="contacted">تم التواصل</option>
                    <option value="converted">اشترك ✓</option>
                    <option value="archived">مؤرشف</option>
                  </select>
                </div>
                <p className="text-navy-700">
                  السن: <strong>{lead.child_age ?? '—'}</strong> • جهاز:{' '}
                  <strong>{lead.has_device ? 'متاح' : 'غير متاح'}</strong>
                </p>
                {lead.selected_plan && <p className="font-semibold text-gold-700">{lead.selected_plan}</p>}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-navy-400">{formatDateTimeAr(lead.created_at)}</span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${lead.phone}`}
                      className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 hover:bg-navy-50"
                    >
                      اتصال
                    </a>
                    {whatsappLink(lead.phone) && (
                      <a
                        href={whatsappLink(lead.phone)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                      >
                        واتساب
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`حذف استفسار "${lead.parent_name}"؟`)) {
                          deleteLead.mutate(lead.id)
                        }
                      }}
                      className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title="محادثات ورسائل الطلاب"
        subtitle="قراءة والرد المباشر على رسائل واستفسارات الطلاب"
        urgentCount={threads.reduce((sum, t) => sum + t.unreadCount, 0)}
        badge={`${threads.length} محادثة`}
        icon={<MessageSquare className="h-5 w-5" />}
        defaultOpen={false}
      >
      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الرسائل...</p>
      ) : threads.length === 0 ? (
        <EmptyState title="لا توجد محادثات بعد — اضغط 'بدء محادثة مع مستخدم' أو 'رسالة جماعية'" />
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
                  {activeThread.studentPhone && (
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://wa.me/2${activeThread.studentPhone.replace(/[^\d]/g, '').replace(/^0?/, '0')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        واتساب مباشر
                      </a>
                      <a
                        href={`tel:${activeThread.studentPhone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-50"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        اتصال هاتف
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-white p-4">
                {activeThread.messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-navy-500">
                    ابدأ بكتابة رسالتك الأولى إلى {activeThread.studentName} بالأسفل.
                  </p>
                ) : (
                  activeThread.messages.map((m) => {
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
                  })
                )}
                <div ref={endRef} />
              </div>

              <form onSubmit={handleSendReply} className="flex items-center gap-2 border-t border-navy-100 bg-navy-50/40 p-3">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`اكتب رسالتك إلى ${activeThread.studentName}...`}
                  className="h-10 flex-1 rounded-xl border border-navy-200 bg-white px-3.5 text-xs text-navy-900 outline-none focus:border-gold-400"
                />
                <Button type="submit" size="sm" variant="gold" loading={sendReply.isPending}>
                  <Send className="h-4 w-4" />
                  إرسال
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}
      </CollapsibleSection>

      {/* User Picker Modal (Start chat with any user) */}
      {pickerOpen && (
        <div
          onClick={() => setPickerOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="text-base font-bold text-navy-900">اختر مستخدماً لبدء الدردشة</h3>
              <button type="button" onClick={() => setPickerOpen(false)} className="rounded-lg p-1 text-navy-500 hover:bg-navy-50">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="ابحث بالاسم أو رقم الهاتف..."
              className="h-10 w-full rounded-xl border border-navy-200 px-3 text-xs"
            />
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {nonAdminUsers
                .filter((u) => {
                  const q = userSearch.trim().toLowerCase()
                  if (!q) return true
                  return u.full_name.toLowerCase().includes(q) || u.phone.toLowerCase().includes(q)
                })
                .map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(u.id)
                      setPickerOpen(false)
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-navy-100 p-3 text-right hover:border-gold-400 hover:bg-navy-50"
                  >
                    <div>
                      <p className="text-xs font-bold text-navy-900">{u.full_name || 'مستخدم'}</p>
                      <p className="text-[11px] text-navy-500" dir="ltr">{u.phone || 'بدون هاتف'}</p>
                    </div>
                    <span className="rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-bold text-gold-300">
                      فتح الدردشة
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Bulk / Targeted Broadcast Modal */}
      {bulkOpen && (
        <div
          onClick={() => setBulkOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <Megaphone className="h-5 w-5 text-gold-600" />
                إرسال رسالة جماعية أو موجهة لمستخدمين محددين
              </h3>
              <button type="button" onClick={() => setBulkOpen(false)} className="rounded-lg p-1 text-navy-500 hover:bg-navy-50">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendBulk} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-navy-900">المستلمون:</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'all' as const, label: `جميع المستخدمين (${nonAdminUsers.length})` },
                    { key: 'students' as const, label: 'الطلاب فقط' },
                    { key: 'instructors' as const, label: 'المدربون فقط' },
                    { key: 'custom' as const, label: `تحديد أشخاص معينين (${bulkSelectedIds.length})` },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setBulkTarget(opt.key)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        bulkTarget === opt.key
                          ? 'border-gold-400 bg-navy-900 text-gold-300'
                          : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {bulkTarget === 'custom' && (
                <div className="space-y-2 rounded-xl border border-navy-100 bg-navy-50/40 p-3">
                  <input
                    type="text"
                    value={bulkSearch}
                    onChange={(e) => setBulkSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو رقم الهاتف..."
                    className="h-9 w-full rounded-lg border border-navy-200 bg-white px-3 text-xs"
                  />
                  <div className="max-h-44 space-y-1.5 overflow-y-auto">
                    {nonAdminUsers
                      .filter((u) => {
                        const q = bulkSearch.trim().toLowerCase()
                        if (!q) return true
                        return u.full_name.toLowerCase().includes(q) || u.phone.toLowerCase().includes(q)
                      })
                      .map((u) => {
                        const checked = bulkSelectedIds.includes(u.id)
                        return (
                          <label
                            key={u.id}
                            className="flex cursor-pointer items-center justify-between rounded-lg bg-white px-3 py-2 text-xs hover:bg-navy-50"
                          >
                            <span className="flex items-center gap-2 font-semibold text-navy-900">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setBulkSelectedIds((prev) =>
                                    e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id),
                                  )
                                }
                              />
                              {u.full_name || 'مستخدم'}
                            </span>
                            <span className="text-[11px] text-navy-500" dir="ltr">
                              {u.phone}
                            </span>
                          </label>
                        )
                      })}
                  </div>
                </div>
              )}

              <input
                type="text"
                value={bulkTitle}
                onChange={(e) => setBulkTitle(e.target.value)}
                placeholder="عنوان الإعلان / الإشعار (اختياري — يظهر أعلى الموقع وفي البوت)"
                className="h-10 w-full rounded-xl border border-navy-200 bg-white px-3 text-xs"
              />

              <Textarea
                label="نص الرسالة / الإعلان *"
                required
                rows={4}
                placeholder="اكتب الرسالة التي ستصل للمستلمين وتظهر لهم كإشعار على الموقع والتطبيق..."
                value={bulkBody}
                onChange={(e) => setBulkBody(e.target.value)}
              />

              <div className="space-y-2 rounded-xl border border-gold-200 bg-gold-50/50 p-3 text-xs">
                <label className="flex cursor-pointer items-center gap-2 font-bold text-navy-900">
                  <input
                    type="checkbox"
                    checked={publishAsTopBanner}
                    onChange={(e) => setPublishAsTopBanner(e.target.checked)}
                  />
                  نشر كإعلان جماعي أعلى الموقع وفي بوت الذكاء الاصطناعي (AI) لكل المستخدمين
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-navy-700">
                  <input
                    type="checkbox"
                    checked={bannerOnly}
                    onChange={(e) => {
                      setBannerOnly(e.target.checked)
                      if (e.target.checked) setPublishAsTopBanner(true)
                    }}
                  />
                  نشر كإعلان أعلى الموقع وفي بوت الـ AI فقط (بدون إرسال رسائل في الشات الفردي)
                </label>
                {(publishAsTopBanner || bannerOnly) && (
                  <div className="space-y-2 rounded-xl border border-navy-200 bg-white p-2.5">
                    <p className="text-[11px] font-bold text-navy-900">مدة بقاء الإعلان (إجراء أساسي):</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBannerDurationMode('timer')}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          bannerDurationMode === 'timer'
                            ? 'border-gold-500 bg-gold-100 text-navy-950'
                            : 'border-navy-200 text-navy-700'
                        }`}
                      >
                        تايمر تنازلي ويختفي تلقائياً
                      </button>
                      <button
                        type="button"
                        onClick={() => setBannerDurationMode('pinned')}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          bannerDurationMode === 'pinned'
                            ? 'border-navy-900 bg-navy-900 text-white'
                            : 'border-navy-200 text-navy-700'
                        }`}
                      >
                        تثبيت دائم على طول
                      </button>
                      {bannerDurationMode === 'timer' && (
                        <input
                          type="number"
                          min="1"
                          required
                          dir="ltr"
                          value={bannerHours}
                          onChange={(e) => setBannerHours(e.target.value)}
                          placeholder="48"
                          className="h-7 w-20 rounded-lg border border-navy-200 px-2 text-xs font-bold text-navy-900"
                        />
                      )}
                      {bannerDurationMode === 'timer' && <span className="text-[11px] text-navy-600">ساعة</span>}
                    </div>
                  </div>
                )}
              </div>

              {bulkDoneMsg && (
                <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">{bulkDoneMsg}</p>
              )}

              <Button
                type="submit"
                variant="gold"
                className="w-full"
                loading={sendBulk.isPending || createNotice.isPending}
                disabled={!bannerOnly && bulkTarget === 'custom' && bulkSelectedIds.length === 0}
              >
                <Send className="h-4 w-4" />
                إرسال الرسالة والإشعار الآن
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
