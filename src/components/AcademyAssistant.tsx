import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Bot, Check, MessageSquareHeart, Play, RefreshCw, Send, ShieldAlert, Sparkles, X } from 'lucide-react'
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
import { openIntensiveReelModal } from '@/lib/promoReel'
import { supabase } from '@/lib/supabase'
import { formatEgp } from '@/lib/utils'
import type { AiFollowup } from '@/types/db'

interface ChatMsg {
  role: 'bot' | 'user'
  text: string
  suggestions?: string[]
  links?: Array<{ label: string; to: string }>
  escalated?: boolean
  actionReel?: boolean
  modelUsed?: string
  debugNote?: string
}

const REEL_QUERY_RE =
  /فيديو|ريل|ريلز|إعلان.*مكثف|اعلان.*مكثف|إعلان.*إجازة|اعلان.*اجازة|إعلان.*مبادرة|اعلان.*مبادرة|إعلان.*الدورة|اعلان.*الدورة|شغل.*إعلان|شغل.*اعلان|هات.*إعلان|هات.*اعلان|فين.*إعلان|فين.*اعلان|video|reel/i

function renderChatText(text: string) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g)
  return segments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={i} className="font-extrabold">
          {seg.slice(2, -2)}
        </strong>
      )
    }
    return seg
  })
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
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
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
    if (open && !user?.id && activeMode === 'personal' && messages.length === 0) {
      setMessages([
        {
          role: 'bot',
          text: 'أهلاً بيك في أكاديمية EPT! 🌟 أنا هنا أساعدك تختار أنسب كورس أو عرض ليك وأجاوب على أي سؤال.\nقولي بس: إنت طالب مدرسة، جامعة، ولا بتدور على مهارة للشغل أونلاين؟',
          suggestions: [
            'إيه الدورات المتاحة وأسعارها؟',
            'احكيلي عن عرض الـ 350 ج.م',
            'رشّح لي أنسب مسار ليا',
          ],
        },
      ])
      return
    }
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
        if (!data || data.length === 0) {
          setMessages((prev) =>
            prev.length === 0
              ? [
                  {
                    role: 'bot',
                    text: `أهلاً يا ${firstName}! 👋 منوّر أكاديمية EPT. تحب نكمّل سوا ونشوف أنسب دورة أو عرض ليك، ولا حابب أراجعلك حالة دوراتك ونقاطك؟`,
                    suggestions: [
                      'إيه الدورات المتاحة وأسعارها؟',
                      'احكيلي عن عرض الـ 350 ج.م',
                      'تذكير بوضعي الحالي',
                    ],
                  },
                ]
              : prev,
          )
          return
        }
        const restored: ChatMsg[] = []
        for (const row of [...data].reverse()) {
          restored.push({ role: 'user', text: row.user_message })
          restored.push({ role: 'bot', text: row.assistant_reply })
        }
        restored.push({
          role: 'bot',
          text: `أهلاً برجوعك يا ${firstName}! 😊 فاكر محادثتنا اللي فاتت — تحب نكمّل من مكان ما وقفنا ولا تسألني عن حاجة جديدة؟`,
          suggestions: [
            'رشّح لي أنسب دورة ليا',
            'احكيلي عن عرض الـ 350 ج.م',
            'تذكير بوضعي الحالي',
          ],
        })
        setMessages((prev) => (prev.length === 0 ? restored : prev))
      })
  }, [open, user?.id, activeMode, messages.length, firstName])

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [open, messages.length, aiThinking])

  function runLocalPersonalFallback(raw: string, fallbackReason?: string) {
    const q = raw.trim().toLowerCase()
    const debugNote = isAdmin && fallbackReason ? `تنبيه للأدمن: رد احتياطي محلي (${fallbackReason})` : undefined
    const specialCourse =
      courses.find((c) => c.id === '98e31344-753e-46bc-a902-b1b31d0aad31') ??
      courses.find((c) => c.require_invite_code || c.title_ar.includes('الإجازة'))

    if (q.includes('تذكير') || q.includes('وضعي') || q.includes('نقاطي') || q.includes('عليّ') || q.includes('عليا')) {
      if (!user) {
        pushReply({
          role: 'bot',
          text: 'علشان أتابع معاك دوراتك ونقاطك وحالة إيصالاتك أول بأول، سجّل حساب مجاني في ثواني وهفتكر كل حاجة عنك دايماً! 😊',
          suggestions: ['إيه الدورات المتاحة وأسعارها؟', 'احكيلي عن عرض الـ 350 ج.م'],
          links: [{ label: 'إنشاء حساب مجاني', to: '/signup' }],
          debugNote,
        })
        return
      }
      if (isInstructor) {
        pushReply({
          role: 'bot',
          text: `أهلاً بيك يا أستاذ ${firstName}! 👋 عندك حالياً ${myRoomsCount} غرفة محاضرات. تحب أفتح لك الغرف ولا الامتحانات؟`,
          links: [
            { label: 'غرف المحاضرات', to: '/rooms' },
            { label: 'الامتحانات والأسئلة', to: '/admin/exams' },
          ],
          debugNote,
        })
        return
      }
      const tips: string[] = [`أهلاً يا ${firstName}! 🌟 رصيدك الحالي: ${profile?.points ?? 0} نقطة.`]
      if (dueInstallment) {
        tips.push(`• تذكير مهم: عليك القسط رقم ${dueInstallment.number} من المنحة الشاملة (${formatEgp(dueInstallment.amount)}).`)
      }
      if (myPendingPaymentsCount > 0) {
        tips.push(`• عندك ${myPendingPaymentsCount} إيصال دفع قيد المراجعة من الإدارة حالياً.`)
      }
      if (myNotices.length > 0) {
        tips.push(`• أحدث إشعار ليك: "${myNotices[0].title_ar}".`)
      }
      if (myEnrollments.length === 0 && !openScholarship) {
        tips.push('• لسه ما سجّلتش في أي دورة — قولي إنت بتدرس إيه أو حابب تتعلم إيه وأنا أرشحلك أنسب بداية فوراً!')
      }
      pushReply({
        role: 'bot',
        text: tips.join('\n'),
        suggestions: ['رشّح لي أنسب مسار ليا', 'احكيلي عن عرض الـ 350 ج.م', 'إزاي الشهادات المعتمدة؟'],
        links: [
          ...(dueInstallment ? [{ label: 'دفع القسط الآن', to: '/student/scholarship' }] : []),
          { label: 'صفحة دوراتي', to: '/student/courses' },
        ],
        debugNote,
      })
      return
    }

    if (REEL_QUERY_RE.test(q)) {
      openIntensiveReelModal()
      pushReply({
        role: 'bot',
        text: `أكيد يا ${firstName}! 🎬 شغّلت لك فيديو **مبادرة EPT Academy لطلاب كل الكليات** اللي بيشرح تفاصيل العرض المكثف للإجازة.\nتقدر تقفله أو تكبّره براحتك، ولو عايز ترجعله تاني هتلاقيه فوق زر المساعد الذكي مباشرةً!`,
        suggestions: ['احكيلي عن عرض الـ 350 ج.م', 'إزاي أجيب كود الدعوة من الليدر؟', 'إيه طريقة الدفع؟'],
        actionReel: true,
        debugNote,
      })
      return
    }

    if (/مش فاهم|مستوعب|غب|مش شغال|انسان|بشري|اكلم الادمن|أكلم الأدمن|مشكلة|تواصل/.test(q)) {
      pushReply({
        role: 'bot',
        text: `حقك عليّ يا ${firstName}! 🙏 خليني أوضحلك ببساطة أو أوصّلك بالأدمن مباشرة.\nقولي بالظبط إنت بتسأل عن أنهي نقطة: اختيار كورس؟ عرض الـ 350 ج.م؟ ولا مشكلة في دفع/شهادة؟`,
        suggestions: [
          'إيه الدورات المتاحة وأسعارها؟',
          'احكيلي عن عرض الـ 350 ج.م',
          'عايز أتواصل مع الأدمن',
        ],
        debugNote,
      })
      if (/ادمن|أدمن|تواصل|مشكلة|بشري/.test(q) && !user) {
        setGuestEscalationText(raw)
      }
      return
    }

    if (/350|500|عرض|إجازة|اجازة|ديبوزيت|200|150|معسكر|هدايا/.test(q)) {
      pushReply({
        role: 'bot',
        text: `بص يا ${firstName}، ده أقوى عرض حالياً في الأكاديمية! 🔥\n**${specialCourse?.title_ar || 'عرض التصميم والذكاء الاصطناعي والبيزنس'}**:\n• السعر الأساسي 500 ج.م — وبكود الدعوة من ليدر الدفعة بتاخده بـ **350 ج.م بس**.\n• تقدر تحجز مقعدك فوراً بـ **ديبوزيت 200 ج.م** وتكمّل الـ 150 ج.م قبل الامتحان والشهادة.\n• الهدايا الحصرية للحدث: تفعيل **Canva Pro** + اشتراك **ChatGPT** لمدة شهر + سحب **Cloud AI** لـ 3 فائزين + شهادة **Design, AI & Digital Business** معتمدة بـ QR Code وLinkedIn (رسوم الشهادة 0 ج.م!).\nتحب تعرف إزاي تحجز أو محتاج كود الدعوة؟`,
        suggestions: [
          'إزاي أجيب كود الدعوة من الليدر؟',
          'إزاي أدفع الديبوزيت 200 ج.م؟',
          'هل الشهادة معتمدة على LinkedIn؟',
        ],
        links: specialCourse ? [{ label: 'فتح صفحة العرض', to: `/courses/${specialCourse.id}` }] : undefined,
        debugNote,
      })
      return
    }

    if (/كود|دعوة|ليدر|خصم/.test(q)) {
      pushReply({
        role: 'bot',
        text: `كود الدعوة بيكون مع ليدر الدفعة أو شريكنا في جامعتك/كليتك، وهو اللي بيفعّلك الاشتراك في الحدث الخاص ويطبّق لك خصم الـ 150 ج.م تلقائياً (فيبقى السعر 350 بدل 500 ج.م)! 🔑\nلو مش معاك كود حالياً، قولي وإحنا نحوّل طلبك للأدمن يساعدك أو تتواصل واتساب.`,
        suggestions: ['احكيلي عن عرض الـ 350 ج.م', 'عايز أتواصل مع الأدمن', 'إيه الدورات اللي مش محتاجة كود؟'],
        debugNote,
      })
      return
    }

    if (/رشح|محتار|أبدأ|ابدا|انسب|أنسب|غالي|متردد|هستفيد|فائدة|مفيش فلوس|فكر/.test(q)) {
      pushReply({
        role: 'bot',
        text: `سؤال ذكي جداً يا ${firstName} وطبيعي تفكر كويس قبل ما تشترك! 💡\nعلشان أرشحلك أحسن حاجة من غير ما تدفع جنيه زيادة عن احتياجك، قولي إنت مين في دول:\n• **طالب جامعة / خريج** عايز مهارة عملية للشغل أونلاين ودخل إضافي.\n• **طالب ثانوي (بكالوريا)** بتدرس منهج البرمجة **QUREO**.\n• **ولي أمر** بتدور على تأسيس قوي لابنك في البرمجة والكمبيوتر والإنجليزي.\nكمان عندنا ميزة الحجز بديبوزيت 200 ج.م وأقساط في المنحة الشاملة علشان البداية تكون سهلة عليك!`,
        suggestions: [
          'أنا طالب جامعة وحابب أشتغل أونلاين',
          'أنا طالب ثانوي (بكالوريا QUREO)',
          'أبحث عن دبلومة للأطفال',
        ],
        debugNote,
      })
      return
    }

    if (/جامعة|جامعه|شغل|فري لانس|freelanc|دخل|تصميم|ذكاء|ai|بيزنس|canva|فوتوشوب/.test(q)) {
      pushReply({
        role: 'bot',
        text: `اختيار ممتاز يا ${firstName}! 🚀 في سوق العمل دلوقتي الشغل الحقيقي بيحتاج 3 مهارات مع بعض: **تصميم احترافي (Canva Pro) + ذكاء اصطناعي (ChatGPT & Prompts) + بيزنس وتسويق منتجات رقمية**.\nالمسار ده بيخليك تبني Portfolio حقيقي وتشتغل على خمسات وكفيل ومستقل وFreelancer.\nتحب تبدأ بـ **العرض المكثف (350 ج.م بكود الدعوة)** ولا تحب تشوف الورش الفردية الطويلة (6 أسابيع)؟`,
        suggestions: ['احكيلي عن عرض الـ 350 ج.م', 'إيه الدورات المتاحة وأسعارها؟', 'هل الشهادة معتمدة على LinkedIn؟'],
        debugNote,
      })
      return
    }

    if (/أطفال|اطفال|ابني|بنتي|مدرسة|إعدادي|اعدادي|ابتدائي|سكراتش|scratch|icdl/.test(q)) {
      const kids = courses.filter((c) => /أطفال|ناشئين|icdl|scratch|روبوت/i.test(c.title_ar))
      pushReply({
        role: 'bot',
        text: `عندنا مسارات عملية ممتعة جداً للأطفال والناشئين تبدأ من الصفر وتبني تفكير برمجي حقيقي: 🌟\n${kids.slice(0, 4).map((c) => `• ${c.title_ar} — ${formatEgp(c.price_egp)}`).join('\n')}\nبالإضافة لـ **المنحة الشاملة** اللي بتجمع الكمبيوتر والبرمجة والتصميم والذكاء الاصطناعي والروبوتات بنظام أقساط مريح!\nابنك/بنتك في سن كام تقريباً علشان أقولك الأنسب؟`,
        suggestions: ['عايز تفاصيل المنحة الشاملة والأقساط', 'إزاي الشهادات المعتمدة؟', 'إيه طريقة الدفع؟'],
        links: [{ label: 'دبلومة الأطفال', to: '/kids-coding' }],
        debugNote,
      })
      return
    }

    if (/شهادة|شهادات|معتمد|معتمدة|لينكد|linkedin|qr|امتحان/.test(q)) {
      pushReply({
        role: 'bot',
        text: `شهادات أكاديمية EPT مصممة عشان تضيف قيمة حقيقية للـ CV بتاعك! 🎓\n• كل شهادة عليها **كود تحقق ID فريد + رمز QR Code** يفتح صفحة التحقق الرسمية فوراً.\n• فيها **عدد الساعات التدريبية** وزرار **إضافة مباشرة على LinkedIn**.\n• وكمان عندنا مسارات تحضير لشهادات عالمية من **Google و Microsoft و Amazon**!\nتحب أشرحلك إمتى الشهادة بتفتح في عرض الـ 350 ج.م أو الدورات التانية؟`,
        suggestions: ['احكيلي عن عرض الـ 350 ج.م', 'إيه الدورات المتاحة وأسعارها؟', 'إزاي أدفع وأحجز؟'],
        links: [{ label: 'صفحة الشهادات والامتحانات', to: '/certificates' }],
        debugNote,
      })
      return
    }

    if (/إنجليزي|انجليزي|english|محادثة|صوتيات/.test(q)) {
      const eng = courses.filter((c) => c.departments?.slug === 'english' || c.departments?.name_ar?.includes('إنجليز'))
      pushReply({
        role: 'bot',
        text: `أهلاً بيك يا ${firstName}! عندك ${eng.length} دورات متميزة في قسم اللغة الإنجليزية:\n${eng.map((c) => `• ${c.title_ar} — ${formatEgp(c.price_egp)}`).join('\n')}\nبتفكر في تأسيس من الصفر، ولا محادثة وطلاقة للشغل، ولا للأطفال؟`,
        suggestions: ['رشّح لي أنسب مسار ليا', 'إيه طريقة الدفع؟', 'هل الشهادة معتمدة على LinkedIn؟'],
        links: [{ label: 'عرض دورات الإنجليزي', to: '/courses?dept=english' }],
        debugNote,
      })
      return
    }

    if (/برمجة|بكالوريا|كيريو|qureo|تكنولوجيا|روبوت|اردوينو|أردوينو|ويب/.test(q)) {
      const tech = courses.filter((c) => c.departments?.slug === 'technology' || c.departments?.name_ar?.includes('تكنولوجيا'))
      pushReply({
        role: 'bot',
        text: `قسم التكنولوجيا عنده ${tech.length} مسارات عملية قوية (بما فيها منهج **QUREO** للبكالوريا):\n${tech.slice(0, 6).map((c) => `• ${c.title_ar} — ${formatEgp(c.price_egp)}`).join('\n')}\nإنت مهتم بالبكالوريا QUREO، ولا التصميم والذكاء الاصطناعي، ولا البرمجة والأردوينو؟`,
        suggestions: ['احكيلي عن عرض الـ 350 ج.م', 'إيه طريقة الدفع؟', 'عايز تفاصيل المنحة الشاملة'],
        links: [{ label: 'عرض كل دورات التكنولوجيا', to: '/courses?dept=technology' }],
        debugNote,
      })
      return
    }

    if (/منح|شامل|قسط|أقساط|اقساط|دبلوم/.test(q)) {
      pushReply({
        role: 'bot',
        text: scholarship
          ? `**${scholarship.title_ar}** بتجمعلك كل مهارات التكنولوجيا في برنامج واحد متكامل! 👑\n• ${scholarship.summary_ar || scholarship.tagline_ar}\n• المصاريف: **${formatEgp(scholarship.total_price_egp)}** متقسمة على **${scholarship.installment_options.join(' أو ')} أقساط** + عضوية ذهبية وشهادة لكل مرحلة.\nتحب أقولك تفاصيل الأوراق المطلوبة أو طريقة الحجز؟`
          : 'المنحة الشاملة بتجمع الكمبيوتر والبرمجة والتصميم والذكاء الاصطناعي والروبوتات بأقساط مريحة — تحب تشوف صفحتها؟',
        suggestions: ['إيه طريقة الدفع؟', 'هل الشهادة معتمدة على LinkedIn؟', 'إيه الدورات المتاحة وأسعارها؟'],
        links: [{ label: 'صفحة المنحة الشاملة', to: '/scholarship' }],
        debugNote,
      })
      return
    }

    if (/دفع|تحويل|فودافون|انستا|حساب|إيصال|ايصال|حجز/.test(q)) {
      pushReply({
        role: 'bot',
        text: `الدفع سهل وسريع جداً في دقيقة واحدة! 💳\n• **فودافون كاش:** ${bank?.vodafone_cash || '01003164911'}\n• **إنستاباي:** ${bank?.instapay || 'راجع صفحة الدفع'}\nبعد التحويل بتبعت صورة الإيصال، وبتتراجع من الإدارة ويتفعل الكورس أو الديبوزيت (200 ج.م) في حسابك فوراً!\nمحتاج رابط الدفع دلوقتي ولا لسه عندك سؤال قبل ما تحجز؟`,
        suggestions: ['احكيلي عن عرض الـ 350 ج.م', 'إزاي أجيب كود الدعوة من الليدر؟', 'هل الشهادة معتمدة على LinkedIn؟'],
        links: [{ label: 'إرسال إيصال الدفع', to: '/student/pay' }],
        debugNote,
      })
      return
    }

    if (/عنوان|مكان|رقم|تليفون|فين|سوهاج|جهينة/.test(q)) {
      pushReply({
        role: 'bot',
        text: `نورّتنا في أي وقت! 📍\n• **العنوان:** ${site?.address || 'سوهاج – جهينة'}\n• **الهاتف:** ${site?.phone || '01203246226'}\n• **واتساب الدعم:** ${site?.whatsapp_support || '01003164911'}\nونشاطنا كمان **أونلاين بالكامل** من أي مكان في مصر! تحب نختارلك أنسب كورس أونلاين؟`,
        suggestions: ['إيه الدورات المتاحة وأسعارها؟', 'احكيلي عن عرض الـ 350 ج.م', 'إيه طريقة الدفع؟'],
        debugNote,
      })
      return
    }

    if (/منتج|ملخص|ملزمة|ملازم|اشتراك/.test(q)) {
      pushReply({
        role: 'bot',
        text: `عندنا ${products.length} منتج رقمي جاهز للتسليم الفوري:\n${products.slice(0, 5).map((p) => `• ${p.title_ar} — ${formatEgp(p.price_egp)}`).join('\n') || 'تصفح صفحة المنتجات.'}\nتحب أساعدك تختار منتج أو كورس يناسب هدفك؟`,
        suggestions: ['إيه الدورات المتاحة وأسعارها؟', 'إيه طريقة الدفع؟'],
        links: [{ label: 'صفحة المنتجات', to: '/products' }],
        debugNote,
      })
      return
    }

    if (/دورة|دورات|كورس|كورسات|متاح|عندكم|اي|ايه|بكام|أسعار|اسعار|سعر/.test(q)) {
      const top = courses.slice(0, 7)
      pushReply({
        role: 'bot',
        text: `أهلاً يا ${firstName}! دي أهم الدورات والبرامج المتاحة عندنا حالياً (${courses.length} دورة): 📚\n${top.map((c) => `• ${c.title_ar} — **${formatEgp(c.price_egp)}**${c.require_invite_code ? ' (350 ج بكود الليدر!)' : ''}`).join('\n')}\nقولي بس إنت بتدرس إيه أو هدفك إيه (شغل أونلاين / بكالوريا / إنجليزي / أطفال) وأنا أرشحلك الأنسب لك بالظبط!`,
        suggestions: [
          'احكيلي عن عرض الـ 350 ج.م',
          'أنا طالب جامعة وحابب أشتغل أونلاين',
          'عايز تفاصيل المنحة الشاملة والأقساط',
        ],
        debugNote,
      })
      return
    }

    pushReply({
      role: 'bot',
      text: `منوّرنا يا ${firstName}! 😊 أنا مستشارك في أكاديمية EPT — بدل ما تلف كتير في الموقع، اسألني مباشرة هنا وهساعدك تختار صح.\nتحب أبدأ معاك بإيه دلوقتي؟`,
      suggestions: [
        'إيه الدورات المتاحة وأسعارها؟',
        'احكيلي عن عرض الـ 350 ج.م',
        'رشّح لي أنسب مسار ليا',
      ],
      debugNote,
    })
  }

  async function handlePersonalPrompt(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed || aiThinking) return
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
        runLocalPersonalFallback(trimmed, `HTTP_${resp.status}`)
        return
      }
      const data = await resp.json().catch(() => null)
      if (!data || data.fallback || !data.reply) {
        runLocalPersonalFallback(trimmed, data?.fallbackReason || 'API_FALLBACK')
        return
      }
      const shouldOpenReel = Boolean(data.openPromoReel) || REEL_QUERY_RE.test(trimmed)
      if (shouldOpenReel) {
        openIntensiveReelModal()
      }
      pushReply({
        role: 'bot',
        text: String(data.reply),
        suggestions: Array.isArray(data.suggestions) && data.suggestions.length > 0 ? data.suggestions : undefined,
        links: Array.isArray(data.links) && data.links.length > 0 ? data.links : undefined,
        escalated: Boolean(data.escalate),
        actionReel: shouldOpenReel,
        modelUsed: typeof data.modelUsed === 'string' && data.modelUsed ? data.modelUsed : undefined,
      })
      if (data.escalate && !user) {
        setGuestEscalationText(trimmed)
      }
    } catch {
      runLocalPersonalFallback(trimmed, 'NETWORK_ERROR')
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
                <p>{renderChatText(m.text)}</p>
                {m.escalated && user && (
                  <p className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                    تم تحويل سؤالك للأدمن تلقائياً — أول ما يرد هيوصلك إشعار فوري في رسائل الدعم ✓
                  </p>
                )}
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {m.suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={aiThinking}
                        onClick={() => void handlePersonalPrompt(s)}
                        className="rounded-full border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 transition hover:border-gold-400 hover:bg-gold-50 disabled:opacity-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                {m.actionReel && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={openIntensiveReelModal}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gold-400 px-3 py-1.5 text-[11px] font-extrabold text-navy-950 transition hover:bg-gold-300"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>تشغيل فيديو إعلان المبادرة</span>
                    </button>
                  </div>
                )}
                {m.links && m.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.links.map((l) => (
                      <Link
                        key={l.to}
                        to={l.to}
                        onClick={() => setOpen(false)}
                        className="rounded-lg bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-navy-950 hover:bg-gold-300"
                      >
                        {l.label} ↗
                      </Link>
                    ))}
                  </div>
                )}
                {isAdmin && m.modelUsed && (
                  <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    ⚡ Gemini AI ({m.modelUsed})
                  </p>
                )}
                {m.debugNote && (
                  <p className="mt-2 text-[10px] font-semibold text-amber-700 opacity-85">{m.debugNote}</p>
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
            <div ref={messagesEndRef} />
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
