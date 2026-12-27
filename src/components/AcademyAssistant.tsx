import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Bot, Check, MessageSquareHeart, RefreshCw, Send, ShieldAlert, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/useAuth'
import { useLiveRooms } from '@/features/community/useCommunity'
import { useCourses } from '@/features/courses/useCourses'
import { useDecideEnrollment, useMyEnrollments, usePendingEnrollments } from '@/features/enrollments/useEnrollments'
import { useMyNotices } from '@/features/notices/useNotices'
import { paymentItemTitle, useDecidePayment, useMyPayments, usePendingPayments } from '@/features/payments/usePayments'
import { useDecideProductOrder, useProductOrdersAdmin, useProducts } from '@/features/products/useProducts'
import { useAdminCounts } from '@/features/revenue/useRevenue'
import { runAdminPlatformHealthAudit } from '@/features/admin/usePlatformHealthAudit'
import { buildInstallmentSchedule, summarizeInstallments } from '@/features/scholarship/installments'
import { useFeaturedScholarship, useMyScholarshipEnrollments } from '@/features/scholarship/useScholarship'
import { useBankSettings, useSiteSettings } from '@/features/settings/useSettings'
import { supabase } from '@/lib/supabase'
import { formatEgp } from '@/lib/utils'
import type { AiFollowup } from '@/types/db'

interface ChatMsg {
  role: 'bot' | 'user'
  text: string
  links?: Array<{ label: string; to: string }>
  escalated?: boolean
}

interface PendingAction {
  summary: string
  run: () => Promise<void>
}

interface AcademyAssistantProps {
  controlledOpen?: boolean
  onOpenChange?: (open: boolean) => void
  hideTrigger?: boolean
}

export function AcademyAssistant({ controlledOpen, onOpenChange, hideTrigger = false }: AcademyAssistantProps = {}) {
  const queryClient = useQueryClient()
  const { user, profile, isAdmin } = useAuth()
  const isInstructor = profile?.role === 'instructor'
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setOpen = (value: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof value === 'function' ? value(open) : value
    if (controlledOpen === undefined) setInternalOpen(next)
    onOpenChange?.(next)
  }
  const [mode, setMode] = useState<'personal' | 'admin'>('admin')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [aiThinking, setAiThinking] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [executing, setExecuting] = useState(false)
  const [guestEscalationText, setGuestEscalationText] = useState<string | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [guestLeadSent, setGuestLeadSent] = useState(false)
  const [pendingFeedback, setPendingFeedback] = useState<AiFollowup | null>(null)
  const [feedbackDraft, setFeedbackDraft] = useState('')
  const [feedbackSent, setFeedbackSent] = useState(false)
  const sessionIdRef = useRef<string>('')
  const memoryLoadedRef = useRef<string>('')
  const [seenNoticeIds, setSeenNoticeIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      return JSON.parse(localStorage.getItem('ept_seen_bot_notices') || '[]') as string[]
    } catch {
      return []
    }
  })

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('ept:open-assistant', onOpen)
    return () => window.removeEventListener('ept:open-assistant', onOpen)
  }, [])

  // Public & personal data
  const { data: courses = [] } = useCourses(false)
  const { data: scholarship } = useFeaturedScholarship()
  const { data: products = [] } = useProducts(false)
  const { data: site } = useSiteSettings()
  const { data: bank } = useBankSettings()
  const { data: myEnrollments = [] } = useMyEnrollments(user?.id)
  const { data: myPayments = [] } = useMyPayments(user?.id)
  const { data: myScholarships = [] } = useMyScholarshipEnrollments(user?.id)
  const { data: myNotices = [] } = useMyNotices(Boolean(user))
  const { data: rooms = [] } = useLiveRooms()

  // Admin-only hooks (only active when isAdmin is true)
  const { data: counts } = useAdminCounts(isAdmin)
  const { data: pendingPayments = [] } = usePendingPayments(isAdmin)
  const { data: pendingEnrollments = [] } = usePendingEnrollments(isAdmin)
  const { data: pendingOrders = [] } = useProductOrdersAdmin('pending', isAdmin)

  const decidePayment = useDecidePayment()
  const decideEnrollment = useDecideEnrollment()
  const decideOrder = useDecideProductOrder()

  function refreshAdminData() {
    if (!isAdmin) return
    queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    queryClient.invalidateQueries({ queryKey: ['payments', 'pending'] })
    queryClient.invalidateQueries({ queryKey: ['enrollments', 'pending'] })
    queryClient.invalidateQueries({ queryKey: ['product-orders', 'admin'] })
  }

  useEffect(() => {
    if (open && isAdmin) {
      refreshAdminData()
    }
  }, [open, isAdmin])

  const activeMode = isAdmin ? mode : 'personal'
  const firstName = profile?.full_name?.trim().split(' ')[0] || 'صديقنا'

  // Build friendly personal reminders for student or instructor
  const openScholarship = myScholarships.find((s) => s.status === 'approved' || s.status === 'pending')
  const dueInstallment = openScholarship
    ? summarizeInstallments(
        buildInstallmentSchedule(openScholarship.total_price_egp, openScholarship.installments_count, openScholarship.payments ?? [])
      ).nextDue
    : null
  const myPendingPaymentsCount = myPayments.filter((p) => p.status === 'pending').length
  const myRoomsCount = isInstructor && user ? rooms.filter((r) => r.instructor_id === user.id).length : 0

  const totalAdminPending = isAdmin
    ? (counts?.payments ?? 0) + (counts?.enrollments ?? 0) + (counts?.orders ?? 0) + (counts?.scholarships ?? 0)
    : 0

  function pushReply(reply: ChatMsg) {
    setMessages((prev) => [...prev, reply])
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    let sid = window.sessionStorage.getItem('ept_ai_session_id')
    if (!sid) {
      sid = `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      window.sessionStorage.setItem('ept_ai_session_id', sid)
    }
    sessionIdRef.current = sid
  }, [])

  // Silently deliver any due scheduled follow-ups/feedback requests for signed-in student
  useEffect(() => {
    if (!user?.id || isAdmin) return
    const key = `delivered:${user.id}`
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(key)) return
    if (typeof window !== 'undefined') window.sessionStorage.setItem(key, '1')
    supabase.rpc('deliver_due_student_followups').then(() => {
      queryClient.invalidateQueries({ queryKey: ['support-messages'] })
    })
  }, [user?.id, isAdmin, queryClient])

  // Check if student has a pending feedback request & load recent AI chat memory on open
  useEffect(() => {
    if (!open || !user?.id || activeMode !== 'personal') return
    supabase
      .from('ai_followups')
      .select('*')
      .eq('user_id', user.id)
      .eq('kind', 'feedback')
      .eq('status', 'sent')
      .order('sent_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data && data[0]) setPendingFeedback(data[0] as AiFollowup)
      })

    if (memoryLoadedRef.current === user.id || messages.length > 0) return
    memoryLoadedRef.current = user.id
    supabase
      .from('ai_chat_logs')
      .select('user_message, assistant_reply')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(4)
      .then(({ data }) => {
        if (!data || data.length === 0) return
        const restored: ChatMsg[] = []
        for (const row of [...data].reverse()) {
          restored.push({ role: 'user', text: row.user_message })
          restored.push({ role: 'bot', text: row.assistant_reply })
        }
        setMessages((prev) => (prev.length === 0 ? restored : prev))
      })
  }, [open, user?.id, activeMode, messages.length])

  function runLocalPersonalFallback(raw: string) {
    const q = raw.trim().toLowerCase()

    if (q.includes('تذكير') || q.includes('علي') || q.includes('وضعي') || q.includes('ملخص')) {
      if (!user) {
        pushReply({
          role: 'bot',
          text: 'أهلاً بك يا بطل! سجّل دخولك أو أنشئ حساباً جديداً لأتابع معك دوراتك ونقاطك وأقساطك أولاً بأول.',
          links: [{ label: 'حساب جديد', to: '/signup' }, { label: 'تسجيل الدخول', to: '/signin' }],
        })
        return
      }
      if (isInstructor) {
        pushReply({
          role: 'bot',
          text: `أهلاً بك يا أستاذ ${firstName}! 👋\n• لديك حالياً ${myRoomsCount} غرفة محاضرات.\n• يمكنك إضافة اختبارات وأسئلة جديدة أو مراجعة كشوف الحضور من صفحة الغرف.`,
          links: [
            { label: 'غرف المحاضرات', to: '/rooms' },
            { label: 'الامتحانات والأسئلة', to: '/admin/exams' },
          ],
        })
        return
      }
      const tips: string[] = [`أهلاً يا ${firstName}! 🌟 رصيدك الحالي: ${profile?.points ?? 0} نقطة.`]
      if (dueInstallment) {
        tips.push(`• تذكير مهم: عليك القسط رقم ${dueInstallment.number} من المنحة الشاملة (${formatEgp(dueInstallment.amount)}).`)
      }
      if (myPendingPaymentsCount > 0) {
        tips.push(`• لديك ${myPendingPaymentsCount} إيصال دفع قيد المراجعة حالياً.`)
      }
      if (myNotices.length > 0) {
        tips.push(`• أحدث إشعار لك: "${myNotices[0].title_ar}".`)
      }
      if (myEnrollments.length === 0 && !openScholarship) {
        tips.push('• لم تسجل في أي دورة بعد — جرب تصفح الدورات أو المنحة الشاملة!')
      }
      pushReply({
        role: 'bot',
        text: tips.join('\n'),
        links: [
          ...(dueInstallment ? [{ label: 'دفع القسط الآن', to: '/student/scholarship' }] : []),
          { label: 'دوراتي وإشعاراتي', to: '/student/courses' },
          { label: 'الشهادات والدوري', to: '/leaderboard' },
        ],
      })
      return
    }

    if (q.includes('إنجليزي') || q.includes('انجليزي') || q.includes('english')) {
      const eng = courses.filter((c) => c.departments?.slug === 'english' || c.departments?.name_ar?.includes('إنجليز'))
      pushReply({
        role: 'bot',
        text: `لدينا ${eng.length} دورات في قسم EPT الإنجليزية:\n` + eng.map((c) => `• ${c.title_ar} (${formatEgp(c.price_egp)})`).join('\n'),
        links: [{ label: 'تصفح دورات الإنجليزي', to: '/courses?dept=english' }],
      })
      return
    }

    if (q.includes('برمجة') || q.includes('بكالوريا') || q.includes('كيريو') || q.includes('qureo') || q.includes('تكنولوجيا') || q.includes('روبوت')) {
      const tech = courses.filter((c) => c.departments?.slug === 'technology' || c.departments?.name_ar?.includes('تكنولوجيا'))
      pushReply({
        role: 'bot',
        text: `لدينا ${tech.length} دورات في قسم التكنولوجيا (بما فيها منهج QUREO للبكالوريا):\n` + tech.slice(0, 5).map((c) => `• ${c.title_ar}`).join('\n'),
        links: [{ label: 'عرض دورات التكنولوجيا', to: '/courses?dept=technology' }],
      })
      return
    }

    if (q.includes('منح') || q.includes('شامل') || q.includes('قسط') || q.includes('أقساط')) {
      pushReply({
        role: 'bot',
        text: scholarship
          ? `${scholarship.title_ar}: ${scholarship.summary_ar || scholarship.tagline_ar}\nالسعر: ${formatEgp(scholarship.total_price_egp)} على ${scholarship.installment_options.join(' أو ')} أقساط.`
          : 'يمكنك مراجعة تفاصيل المنحة الشاملة من صفحة المنحة.',
        links: [{ label: 'صفحة المنحة الشاملة', to: '/scholarship' }],
      })
      return
    }

    if (q.includes('دفع') || q.includes('تحويل') || q.includes('فودافون') || q.includes('انستا') || q.includes('حساب')) {
      pushReply({
        role: 'bot',
        text: `طرق التحويل المعتمدة:\n• فودافون كاش: ${bank?.vodafone_cash || 'راجع صفحة الدفع'}\n• إنستاباي: ${bank?.instapay || 'راجع صفحة الدفع'}\nبعد التحويل ارفع صورة الإيصال ليتم التفعيل.`,
        links: [{ label: 'إرسال إيصال دفع', to: '/student/pay' }],
      })
      return
    }

    if (q.includes('عنوان') || q.includes('مكان') || q.includes('رقم') || q.includes('تليفون') || q.includes('فين')) {
      pushReply({
        role: 'bot',
        text: `عنوان الأكاديمية: ${site?.address || 'سوهاج – جهينة'}\nالهاتف: ${site?.phone || '—'}`,
        links: [{ label: 'المنحة الشاملة', to: '/scholarship' }, { label: 'الدورات', to: '/courses' }],
      })
      return
    }

    if (q.includes('كانفا') || q.includes('منتج') || q.includes('اشتراك')) {
      pushReply({
        role: 'bot',
        text: `المنتجات الرقمية المتاحة (${products.length}):\n` + (products.slice(0, 4).map((p) => `• ${p.title_ar} (${formatEgp(p.price_egp)})`).join('\n') || 'تصفح صفحة المنتجات.'),
        links: [{ label: 'المنتجات الرقمية', to: '/products' }],
      })
      return
    }

    pushReply({
      role: 'bot',
      text: user
        ? `أهلاً يا ${firstName}! أنا هنا أساعدك في أي وقت. اسألني عن وضعك الحالي ("تذكير بوضعي")، أو عن الدورات والمنحة والدفع.`
        : 'أهلاً بك في أكاديمية EPT! أساعدك في اختيار الكورس المناسب (إنجليزي، برمجة، QUREO بكالوريا)، أو المنحة الشاملة، أو طريقة الدفع.',
      links: [
        { label: 'الدورات', to: '/courses' },
        { label: 'المنحة الشاملة', to: '/scholarship' },
        { label: 'المنتجات', to: '/products' },
      ],
    })
  }

  async function handlePersonalPrompt(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) return
    const historySnapshot = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }))
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }])
    setAiThinking(true)
    setGuestLeadSent(false)

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token ?? ''
      const resp = await fetch('/api/assistant-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          sessionId: sessionIdRef.current || 'anon',
          history: historySnapshot,
          visitorName: profile?.full_name || guestName || '',
          visitorPhone: profile?.phone || guestPhone || '',
        }),
      })
      if (!resp.ok) {
        runLocalPersonalFallback(trimmed)
        return
      }
      const data = await resp.json().catch(() => null)
      if (!data || data.fallback || !data.reply) {
        runLocalPersonalFallback(trimmed)
        return
      }
      pushReply({
        role: 'bot',
        text: String(data.reply),
        links: Array.isArray(data.links) && data.links.length > 0 ? data.links : undefined,
        escalated: Boolean(data.escalate),
      })
      if (data.escalate && !user) {
        setGuestEscalationText(trimmed)
      }
    } catch {
      runLocalPersonalFallback(trimmed)
    } finally {
      setAiThinking(false)
    }
  }

  async function submitGuestEscalation(e: FormEvent) {
    e.preventDefault()
    if (!guestEscalationText || !guestPhone.trim()) return
    const { error } = await supabase.from('leads').insert({
      source: 'ai_assistant_escalation',
      parent_name: guestName.trim() || 'زائر عبر المساعد الذكي',
      phone: guestPhone.trim(),
      notes: guestEscalationText,
      status: 'new',
    })
    if (!error) {
      setGuestLeadSent(true)
      setGuestEscalationText(null)
      pushReply({
        role: 'bot',
        text: 'تم إرسال سؤالك وبياناتك للأدمن بنجاح ✅ وهيتواصل معاك في أقرب وقت!',
      })
    }
  }

  async function submitStudentFeedback(e: FormEvent) {
    e.preventDefault()
    if (!pendingFeedback || !user || !feedbackDraft.trim()) return
    await supabase
      .from('ai_followups')
      .update({
        status: 'replied',
        student_feedback: feedbackDraft.trim(),
        replied_at: new Date().toISOString(),
      })
      .eq('id', pendingFeedback.id)
    await supabase.from('support_messages').insert({
      student_id: user.id,
      sender_id: user.id,
      sender_role: 'student',
      student_email: user.email || '',
      body: `⭐ [فيدباك الطالب]: ${feedbackDraft.trim()}`,
      is_read_by_admin: false,
      is_read_by_student: true,
    })
    setFeedbackDraft('')
    setFeedbackSent(true)
    setPendingFeedback(null)
    queryClient.invalidateQueries({ queryKey: ['support-messages'] })
  }

  async function handleAdminPrompt(raw: string) {
    if (!isAdmin) return
    const q = raw.trim()
    setMessages((prev) => [...prev, { role: 'user', text: q }])

    if (/فحص|تشيك|صحة|مشاكل|اخطاء|أخطاء|تدقيق|مراجعة المنصة/.test(q)) {
      setAiThinking(true)
      try {
        const report = await runAdminPlatformHealthAudit()
        if (report.findings.length === 0) {
          pushReply({
            role: 'bot',
            text: '✅ المنصة سليمة 100% — تم فحص الامتحانات، الأسعار، الأكواد، المدفوعات، والدورات ولا توجد أي مشاكل تشغيلية الآن!',
          })
          return
        }
        const iconMap = { critical: '🔴 حرج', warning: '🟡 تنبيه', info: 'ℹ️ تحسين' } as const
        const lines = [
          `📋 نتيجة فحص صحة المنصة (${report.criticalCount} حرج • ${report.warningCount} تنبيه • ${report.infoCount} تحسين):`,
          ...report.findings.slice(0, 8).map((f) => `${iconMap[f.severity]}: ${f.title}\n   ${f.detail}`),
        ]
        const uniqueLinks: Array<{ label: string; to: string }> = []
        const seenTo = new Set<string>()
        for (const f of report.findings) {
          if (seenTo.has(f.to)) continue
          seenTo.add(f.to)
          uniqueLinks.push({ label: f.linkLabel, to: f.to })
          if (uniqueLinks.length >= 4) break
        }
        pushReply({ role: 'bot', text: lines.join('\n'), links: uniqueLinks })
      } catch {
        pushReply({ role: 'bot', text: 'تعذر إتمام فحص المنصة حالياً — حاول مرة أخرى.' })
      } finally {
        setAiThinking(false)
      }
      return
    }

    if (q.includes('فيدباك') || q.includes('رأي الناس') || q.includes('صامت') || q.includes('متابع')) {
      pushReply({
        role: 'bot',
        text: 'جهّزت لك قسم المساعد الذكي في الإنبوكس — هناك تقدر تشوف العملاء اللي سألوا وسكتوا، وتحدد لكل واحد (ارجع له بعد يوم / 3 أيام / أسبوع / شهر)، أو ترسل حملة فيدباك لكل الطلاب أو لدورة محددة بضغطة زر!',
        links: [{ label: 'فتح متابعة الصامتين والفيدباك', to: '/admin/inbox#ai-crm' }],
      })
      return
    }

    if (q.includes('اعتماد') || q.includes('وافق') || q.includes('قبول')) {
      if (q.includes('طلب') || q.includes('دورة') || q.includes('تسجيل')) {
        const target = pendingEnrollments.find((e) => q.includes(e.profiles?.full_name ?? '___')) ?? pendingEnrollments[0]
        if (!target || !user) {
          pushReply({ role: 'bot', text: 'لا توجد طلبات تسجيل معلقة حالياً.' })
          return
        }
        setPendingAction({
          summary: `قبول طلب تسجيل "${target.profiles?.full_name || 'طالب'}" في "${target.courses?.title_ar || 'دورة'}"`,
          run: async () => {
            await decideEnrollment.mutateAsync({ id: target.id, status: 'approved', decidedBy: user.id })
          },
        })
        pushReply({ role: 'bot', text: 'جهزتُ الإجراء بالأسفل — اضغط "موافقة وتنفيذ" للتأكيد:' })
        return
      }

      if (q.includes('منتج') || q.includes('كانفا')) {
        const target = pendingOrders.find((o) => q.includes(o.buyer_name)) ?? pendingOrders[0]
        if (!target || !user) {
          pushReply({ role: 'bot', text: 'لا توجد طلبات منتجات معلقة حالياً.' })
          return
        }
        setPendingAction({
          summary: `اعتماد طلب منتج "${target.products?.title_ar || ''}" للمشتري "${target.buyer_name}" (${formatEgp(target.amount_egp)})`,
          run: async () => {
            await decideOrder.mutateAsync({ id: target.id, status: 'approved', decidedBy: user.id })
          },
        })
        pushReply({ role: 'bot', text: 'جهزتُ الإجراء بالأسفل — اضغط "موافقة وتنفيذ" للتأكيد:' })
        return
      }

      const targetPay = pendingPayments.find((p) => q.includes(p.profiles?.full_name ?? '___')) ?? pendingPayments[0]
      if (!targetPay || !user) {
        pushReply({ role: 'bot', text: 'لا توجد إيصالات دفع معلقة حالياً.' })
        return
      }
      setPendingAction({
        summary: `اعتماد إيصال "${targetPay.profiles?.full_name || 'طالب'}" بمبلغ ${formatEgp(targetPay.amount_egp)} (${paymentItemTitle(targetPay)})`,
        run: async () => {
          await decidePayment.mutateAsync({ id: targetPay.id, status: 'approved', decidedBy: user.id })
        },
      })
      pushReply({ role: 'bot', text: 'جهزتُ الإجراء بالأسفل — اضغط "موافقة وتنفيذ" للتأكيد:' })
      return
    }

    if (q.includes('ملخص') || q.includes('إخطار') || q.includes('معلق') || q.includes('دفع')) {
      refreshAdminData()
      const lines: string[] = [
        `• إجمالي الطلاب المسجلين: ${counts?.students ?? 0}`,
        `• إيصالات دفع معلقة: ${pendingPayments.length}`,
        `• طلبات دورات معلقة: ${pendingEnrollments.length}`,
        `• طلبات منتجات معلقة: ${pendingOrders.length}`,
        `• طلبات منحة معلقة: ${counts?.scholarships ?? 0}`,
      ]
      if (pendingPayments.length > 0) {
        lines.push('\nأبرز من ينتظر تأكيد الدفع:')
        pendingPayments.slice(0, 4).forEach((p) => {
          lines.push(`- ${p.profiles?.full_name || 'طالب'}: ${formatEgp(p.amount_egp)} (${paymentItemTitle(p)})`)
        })
      }
      pushReply({
        role: 'bot',
        text: lines.join('\n'),
        links: [
          { label: 'مراجعة الإيصالات', to: '/admin/payments' },
          { label: 'طلبات الدورات', to: '/admin/enrollments' },
        ],
      })
      return
    }

    pushReply({
      role: 'bot',
      text: 'أستطيع فحص صحة المنصة بالكامل ("فحص صحة المنصة")، تذكيرك بالمهام المعلقة ("ملخص المعلق")، فتح متابعة الصامتين والفيدباك، أو تجهيز اعتماد دفع/تسجيل/منتج بموافقتك أولاً.',
      links: [{ label: 'لوحة الأدمن', to: '/admin' }],
    })
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!input.trim()) return
    const text = input
    setInput('')
    if (activeMode === 'admin') void handleAdminPrompt(text)
    else void handlePersonalPrompt(text)
  }

  async function confirmPendingAction() {
    if (!pendingAction || !isAdmin) return
    setExecuting(true)
    try {
      await pendingAction.run()
      pushReply({ role: 'bot', text: `تم التنفيذ بنجاح: ${pendingAction.summary} ✅` })
      setPendingAction(null)
    } catch (err) {
      pushReply({
        role: 'bot',
        text: `تعذر تنفيذ الإجراء: ${err instanceof Error ? err.message : 'حدث خطأ غير متوقع'}`,
      })
    } finally {
      setExecuting(false)
    }
  }

  const quickChips =
    activeMode === 'admin'
      ? ['فحص صحة المنصة', 'ملخص المعلق', 'متابعة الصامتين / فيدباك', 'اعتماد أول دفع', 'قبول طلب دورة', 'اعتماد طلب منتج']
      : [
          ...(user ? ['تذكير بوضعي'] : []),
          'رشّح لي أنسب دورة ليا',
          'تفاصيل عرض الـ 350 ج.م',
          'المنحة الشاملة والأقساط',
          'هل الشهادات معتمدة؟',
        ]

  const unseenNoticeCount = !isAdmin ? myNotices.filter((n) => !seenNoticeIds.includes(n.id)).length : 0

  useEffect(() => {
    if (open && !isAdmin && unseenNoticeCount > 0) {
      const next = Array.from(new Set([...seenNoticeIds, ...myNotices.map((n) => n.id)]))
      setSeenNoticeIds(next)
      try {
        localStorage.setItem('ept_seen_bot_notices', JSON.stringify(next))
      } catch {
        // ignore
      }
    }
  }, [open, isAdmin, unseenNoticeCount, myNotices])

  return (
    <>
      {!hideTrigger && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="المساعد الذكي"
          className="fixed bottom-5 right-5 z-40 flex h-12 items-center gap-2 rounded-full bg-navy-800 px-4 text-sm font-bold text-gold-300 shadow-lift ring-2 ring-gold-400/50 transition-transform hover:scale-105 hover:bg-navy-900 print:hidden"
        >
          <Bot className="h-5 w-5" />
          <span className="hidden sm:inline">المساعد الذكي</span>
          {isAdmin && totalAdminPending > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {totalAdminPending}
            </span>
          )}
          {!isAdmin && unseenNoticeCount > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {unseenNoticeCount}
            </span>
          )}
        </button>
      )}

      {open && (
        <div className="fixed bottom-20 left-4 right-4 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-3xl border border-navy-200 bg-white shadow-lift sm:right-auto sm:w-96 print:hidden">
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-400" />
              <span className="text-sm font-bold">
                {activeMode === 'admin'
                  ? 'مساعد الإدارة (حصري للأدمن)'
                  : user
                    ? `مرحباً ${firstName} 👋`
                    : 'مساعد أكاديمية EPT'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={refreshAdminData}
                    title="تحديث الإشعارات الآن"
                    aria-label="تحديث"
                    className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode((m) => (m === 'admin' ? 'personal' : 'admin'))
                      setMessages([])
                      setPendingAction(null)
                    }}
                    className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20"
                  >
                    {mode === 'admin' ? 'وضع الزائر' : 'وضع الأدمن'}
                  </button>
                </>
              )}
              <button type="button" onClick={() => setOpen(false)} aria-label="إغلاق" className="p-1 hover:text-gold-300">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {activeMode === 'admin' ? (
              <div className="rounded-2xl border border-gold-300 bg-gold-50 p-3 text-navy-950 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert className="h-4 w-4 text-gold-700" />
                  <span>تذكير الإدارة اللحظي</span>
                </div>
                <p>
                  إجمالي الطلاب: <strong>{counts?.students ?? 0}</strong> • لديك{' '}
                  <strong>{pendingPayments.length}</strong> إيصال دفع،{' '}
                  <strong>{pendingEnrollments.length}</strong> طلب دورة، و{' '}
                  <strong>{pendingOrders.length}</strong> طلب منتج بانتظار المراجعة.
                </p>
              </div>
            ) : user && !isInstructor ? (
              <div className="rounded-2xl border border-navy-100 bg-navy-50/70 p-3 text-navy-900 space-y-1">
                <p className="font-bold">أهلاً يا {firstName}! 🌟</p>
                <p>
                  رصيدك: <strong>{profile?.points ?? 0} نقطة</strong>
                  {dueInstallment && ` • تنبيه: عليك قسط ${dueInstallment.number} (${formatEgp(dueInstallment.amount)})`}
                </p>
              </div>
            ) : isInstructor ? (
              <div className="rounded-2xl border border-navy-100 bg-navy-50/70 p-3 text-navy-900 space-y-1">
                <p className="font-bold">أهلاً أستاذ {firstName}! 👋</p>
                <p>لديك {myRoomsCount} غرفة محاضرات. تقدر تسألني في أي وقت!</p>
              </div>
            ) : null}

            {activeMode === 'personal' && myNotices.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-gold-300 bg-gold-50/70 p-3 text-navy-950">
                <p className="font-bold text-navy-900">📢 إشعارات وإعلانات الإدارة ({myNotices.length}):</p>
                {myNotices.slice(0, 3).map((n) => (
                  <div key={n.id} className="rounded-xl bg-white/90 p-2.5 text-[11px] shadow-xs">
                    <p className="font-bold text-navy-950">{n.title_ar}</p>
                    {n.body_ar && <p className="mt-0.5 text-navy-700">{n.body_ar}</p>}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => (activeMode === 'admin' ? handleAdminPrompt(chip) : handlePersonalPrompt(chip))}
                  className="rounded-full border border-navy-200 bg-navy-50 px-2.5 py-1 text-[11px] font-semibold text-navy-800 hover:bg-gold-100"
                >
                  {chip}
                </button>
              ))}
            </div>

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl p-3 whitespace-pre-line leading-relaxed ${
                  m.role === 'user' ? 'bg-navy-800 text-white mr-6' : 'bg-navy-50 text-navy-950 ml-4'
                }`}
              >
                <p>{m.text}</p>
                {m.escalated && user && (
                  <p className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                    تم تحويل سؤالك للأدمن تلقائياً — أول ما يرد هيوصلك إشعار فوري في رسائل الدعم ✓
                  </p>
                )}
                {m.links && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.links.map((l) => (
                      <Link
                        key={l.to}
                        to={l.to}
                        onClick={() => setOpen(false)}
                        className="rounded-lg bg-gold-400 px-2 py-1 text-[11px] font-bold text-navy-950 hover:bg-gold-300"
                      >
                        {l.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {aiThinking && (
              <div className="ml-4 inline-flex items-center gap-1.5 rounded-2xl bg-navy-50 px-3 py-2 text-[11px] font-semibold text-navy-600">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-500" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-500 [animation-delay:0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-500 [animation-delay:0.3s]" />
                <span>يكتب الآن...</span>
              </div>
            )}

            {activeMode === 'personal' && pendingFeedback && (
              <form onSubmit={submitStudentFeedback} className="space-y-2 rounded-2xl border-2 border-rose-300 bg-rose-50/60 p-3">
                <div className="flex items-center gap-1.5 font-bold text-rose-900">
                  <MessageSquareHeart className="h-4 w-4 text-rose-600" />
                  <span>شاركنا رأيك السريع يا {firstName}!</span>
                </div>
                <p className="text-[11px] text-navy-700">{pendingFeedback.sent_message || 'إيه رأيك في تجربتك معنا وإيه اللي تحب نطوره؟'}</p>
                <textarea
                  rows={2}
                  required
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  placeholder="اكتب رأيك بكل صراحة..."
                  className="w-full rounded-xl border border-navy-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <Button type="submit" size="sm" variant="gold">إرسال الفيدباك</Button>
              </form>
            )}
            {feedbackSent && (
              <p className="rounded-xl bg-emerald-50 p-2.5 text-[11px] font-bold text-emerald-800">
                شكراً جداً لرأيك الغالي يا {firstName}! 🌟
              </p>
            )}

            {!user && guestEscalationText && !guestLeadSent && (
              <form onSubmit={submitGuestEscalation} className="space-y-2 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3">
                <p className="font-bold text-amber-950">اكتب اسمك ورقم الواتساب عشان الأدمن يرد عليك بنفسه:</p>
                <input
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="اسمك"
                  className="w-full rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  required
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="رقم الواتساب (مثال: 010...)"
                  dir="ltr"
                  className="w-full rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <Button type="submit" size="sm" variant="gold">إرسال سؤالي للأدمن</Button>
              </form>
            )}

            {isAdmin && pendingAction && (
              <div className="space-y-2 rounded-2xl border-2 border-gold-400 bg-gold-50 p-3">
                <p className="font-bold text-navy-950">تأكيد التنفيذ (مطلوب موافقتك):</p>
                <p className="text-navy-800">{pendingAction.summary}</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" loading={executing} onClick={confirmPendingAction}>
                    <Check className="h-3.5 w-3.5" />
                    موافقة وتنفيذ
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setPendingAction(null)}>
                    إلغاء
                  </Button>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-navy-100 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={activeMode === 'admin' ? 'اكتب أمراً أو اسأل عن المعلق...' : 'اسألني عن وضعك، الدورات، المنحة...'}
              className="flex-1 rounded-xl border border-navy-200 px-3 py-2 text-xs focus:outline-none focus:border-navy-500"
            />
            <Button type="submit" size="sm" variant="gold">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </>
  )
}
