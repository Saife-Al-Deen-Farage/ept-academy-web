import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Crown,
  Download,
  Eye,
  GraduationCap,
  Inbox,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Presentation,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react'
import { AdminUserInspectorModal } from '@/components/AdminUserInspectorModal'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useInstructorAppsAdmin, useLiveRooms, useRoomTicketsAdmin } from '@/features/community/useCommunity'
import { useCourses } from '@/features/courses/useCourses'
import { usePendingEnrollments } from '@/features/enrollments/useEnrollments'
import { useAllExamsAdmin, useCertificatesAdmin } from '@/features/exams/useExams'
import { paymentItemTitle, usePendingPayments } from '@/features/payments/usePayments'
import { usePendingPresentationRequestsCount } from '@/features/presentations/usePresentations'
import { useProductOrdersAdmin, useProducts } from '@/features/products/useProducts'
import { useAllProfiles } from '@/features/profile/useProfile'
import {
  revenueByItem,
  revenueRangeLabels,
  summarizeRevenue,
  useAdminCounts,
  useDeleteRevenueEntry,
  useRevenueEntries,
  type RevenueRange,
} from '@/features/revenue/useRevenue'
import { useSchedules } from '@/features/schedule/useSchedule'
import { useBankSettings } from '@/features/settings/useSettings'
import { useAdminSupportInbox, useSendAdminSupportReply } from '@/features/support/useSupportMessages'
import { useVipSubsAdmin } from '@/features/vip/useVip'
import { downloadExcel } from '@/lib/csv'
import { paymentMethodLabels, revenueSourceLabels } from '@/lib/labels'
import { openReceipt } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import { formatDateTimeAr, formatEgp, whatsappLink } from '@/lib/utils'
import type { AppInstallClaim, LuckyWheelDraw, Profile, RevenueEntry } from '@/types/db'

type AdminWorkspaceTab = 'focus' | 'revenue' | 'play_wheel' | 'sections'

interface FeedItem {
  id: string
  category: string
  badgeClass: string
  title: string
  subtitle: string
  meta?: string
  timestamp: string
  to: string
  receiptPath?: string | null
  tabOverride?: AdminWorkspaceTab
}

export function AdminDashboardPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<AdminWorkspaceTab>('focus')
  const [showQuietCards, setShowQuietCards] = useState(false)
  const [showMissingAlerts, setShowMissingAlerts] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const [range, setRange] = useState<RevenueRange>('30d')
  const [selectedMonth, setSelectedMonth] = useState('')
  const { data: profiles = [] } = useAllProfiles()
  const sendReply = useSendAdminSupportReply()
  const [chatTarget, setChatTarget] = useState<{ studentId: string; name: string; item: string } | null>(null)
  const [chatBody, setChatBody] = useState('')
  const [chatSent, setChatSent] = useState('')
  const [quickUserQuery, setQuickUserQuery] = useState('')
  const [inspectedUser, setInspectedUser] = useState<Profile | null>(null)

  const quickUserMatches = useMemo(() => {
    const q = quickUserQuery.trim().toLowerCase()
    if (!q) return []
    const starts: Profile[] = []
    const contains: Profile[] = []
    for (const p of profiles) {
      const name = (p.full_name || '').toLowerCase()
      const phone = (p.phone || '').toLowerCase()
      if (name.startsWith(q) || name.split(/\s+/).some((w) => w.startsWith(q))) {
        starts.push(p)
      } else if (name.includes(q) || phone.includes(q)) {
        contains.push(p)
      }
    }
    return [...starts, ...contains].slice(0, 8)
  }, [profiles, quickUserQuery])

  const { data: counts } = useAdminCounts()
  const { data: entries = [], isLoading } = useRevenueEntries(range, selectedMonth)
  const deleteRevenue = useDeleteRevenueEntry()
  const { data: courses = [] } = useCourses(true)
  const { data: products = [] } = useProducts(true)
  const { data: exams = [] } = useAllExamsAdmin()
  const { data: schedules = [] } = useSchedules()
  const { data: bank } = useBankSettings()
  const { data: inboxRows = [] } = useAdminSupportInbox(true)
  const { data: certs = [] } = useCertificatesAdmin()
  const { data: roomTickets = [] } = useRoomTicketsAdmin(true)
  const { data: rooms = [] } = useLiveRooms()
  const { data: instructorApps = [] } = useInstructorAppsAdmin()
  const { data: vipSubs = [] } = useVipSubsAdmin(true)
  const { data: pendingPayments = [] } = usePendingPayments(true)
  const { data: pendingEnrollments = [] } = usePendingEnrollments(true)
  const { data: pendingOrders = [] } = useProductOrdersAdmin('pending', true)
  const { data: pendingPresRequests = 0 } = usePendingPresentationRequestsCount(true)

  const unreadSupportMessages = useMemo(
    () => inboxRows.filter((m) => m.sender_role === 'student' && !m.is_read_by_admin),
    [inboxRows],
  )
  const unreadSupportCount = unreadSupportMessages.length
  const pendingCertList = useMemo(() => certs.filter((c) => c.status === 'pending_review'), [certs])
  const pendingCertReviews = pendingCertList.length
  const pendingRoomTickets = roomTickets.filter((t) => t.status === 'pending').length
  const pendingRooms = rooms.filter(
    (r) =>
      r.price_status === 'pending' ||
      (!r.is_active && r.price_status !== 'rejected') ||
      (r.has_certificate && !r.certificate_approved),
  ).length
  const pendingInstructors = instructorApps.filter((a) => a.status === 'pending').length
  const pendingVipList = useMemo(() => vipSubs.filter((v) => v.status === 'pending'), [vipSubs])
  const pendingVipSubs = pendingVipList.length

  const { data: newLeadsCount = 0 } = useQuery({
    queryKey: ['admin', 'new-leads-count'],
    queryFn: async () => {
      const { count } = await supabase
        .from('leads')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'new')
      return count ?? 0
    },
  })
  const inboxTotalCount = unreadSupportCount + newLeadsCount

  const { data: playClaims = [] } = useQuery({
    queryKey: ['admin', 'app-install-claims'],
    queryFn: async (): Promise<AppInstallClaim[]> => {
      const { data, error } = await supabase
        .from('app_install_claims')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) return []
      return (data as AppInstallClaim[]) ?? []
    },
  })
  const pendingPlayList = useMemo(() => playClaims.filter((c) => c.status === 'pending'), [playClaims])
  const pendingPlayClaims = pendingPlayList.length

  const { data: latestWheelDraw = null } = useQuery({
    queryKey: ['admin', 'latest-lucky-wheel'],
    queryFn: async (): Promise<LuckyWheelDraw | null> => {
      const { data, error } = await supabase
        .from('lucky_wheel_draws')
        .select('*')
        .in('status', ['spinning', 'finished'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) return null
      return (data as LuckyWheelDraw | null) ?? null
    },
  })

  const [claimBusyId, setClaimBusyId] = useState<string | null>(null)
  const [wheelTitle, setWheelTitle] = useState('السحب المباشر على حساب Cloud AI')
  const [wheelPrize, setWheelPrize] = useState('حساب Cloud AI / ChatGPT Plus')
  const [wheelDuration, setWheelDuration] = useState('60')
  const [wheelWinnerMode, setWheelWinnerMode] = useState<'weighted' | 'manual'>('weighted')
  const [wheelManualWinnerId, setWheelManualWinnerId] = useState('')
  const [wheelBusy, setWheelBusy] = useState(false)
  const [wheelFeedback, setWheelFeedback] = useState('')

  async function handleRefreshAll() {
    setRefreshing(true)
    await queryClient.invalidateQueries()
    window.setTimeout(() => setRefreshing(false), 550)
  }

  async function handleDecidePlayClaim(claim: AppInstallClaim, approve: boolean) {
    setClaimBusyId(claim.id)
    try {
      const note = approve
        ? 'تمت مراجعة صورة التثبيت وإضافة +50 نقطة لحسابك'
        : 'لم يتم التأكد من صورة تثبيت التطبيق من Google Play'
      const { error } = await supabase
        .from('app_install_claims')
        .update({
          status: approve ? 'approved' : 'rejected',
          decision_reason: note,
          decided_by: user?.id ?? null,
          decided_at: new Date().toISOString(),
        })
        .eq('id', claim.id)
      if (error) throw error
      await queryClient.invalidateQueries({ queryKey: ['admin', 'app-install-claims'] })
      await queryClient.invalidateQueries({ queryKey: ['leaderboard'] })
    } finally {
      setClaimBusyId(null)
    }
  }

  async function handleStartLiveWheel() {
    const studentProfiles = profiles.filter((p) => p.role === 'student')
    if (studentProfiles.length === 0) {
      setWheelFeedback('لا يوجد طلاب مسجلون حالياً لإجراء السحب.')
      return
    }
    let chosen = studentProfiles[0]
    if (wheelWinnerMode === 'manual') {
      const found = studentProfiles.find((p) => p.id === wheelManualWinnerId)
      if (!found) {
        setWheelFeedback('يرجى اختيار الطالب الفائز من القائمة أولاً.')
        return
      }
      chosen = found
    } else {
      const weights = studentProfiles.map((p) => Math.max(10, (p.points ?? 0) + 10))
      const totalWeight = weights.reduce((a, b) => a + b, 0)
      let roll = Math.random() * totalWeight
      for (let i = 0; i < studentProfiles.length; i++) {
        roll -= weights[i]
        if (roll <= 0) {
          chosen = studentProfiles[i]
          break
        }
      }
    }

    const durationSec = Math.max(5, Math.min(300, Number(wheelDuration) || 60))
    const now = new Date()
    const endsAt = new Date(now.getTime() + durationSec * 1000)
    const participants = [...studentProfiles]
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
      .slice(0, 12)
      .map((p) => ({ id: p.id, name: p.full_name || p.phone || 'طالب', points: p.points ?? 0 }))

    setWheelBusy(true)
    setWheelFeedback('')
    try {
      await supabase
        .from('lucky_wheel_draws')
        .update({ status: 'cancelled' })
        .in('status', ['spinning', 'finished'])

      const { error } = await supabase.from('lucky_wheel_draws').insert({
        title_ar: wheelTitle.trim() || 'السحب المباشر',
        prize_ar: wheelPrize.trim() || 'حساب Cloud AI',
        spin_duration_seconds: durationSec,
        status: 'spinning',
        winner_id: chosen.id,
        winner_name: chosen.full_name || chosen.phone || 'طالب بالأكاديمية',
        participants,
        starts_at: now.toISOString(),
        ends_at: endsAt.toISOString(),
        created_by: user?.id ?? null,
      })
      if (error) throw error
      setWheelFeedback(
        `تم إطلاق عجلة الحظ المباشرة! الفائز المحدد: ${chosen.full_name || chosen.phone} (لمدة ${durationSec} ثانية).`,
      )
      await queryClient.invalidateQueries({ queryKey: ['admin', 'latest-lucky-wheel'] })
      await queryClient.invalidateQueries({ queryKey: ['live-lucky-wheel'] })
    } catch (err) {
      setWheelFeedback(err instanceof Error ? err.message : 'تعذر إطلاق السحب')
    } finally {
      setWheelBusy(false)
    }
  }

  async function handleArchiveWheel() {
    setWheelBusy(true)
    try {
      await supabase
        .from('lucky_wheel_draws')
        .update({ status: 'cancelled' })
        .in('status', ['spinning', 'finished'])
      await queryClient.invalidateQueries({ queryKey: ['admin', 'latest-lucky-wheel'] })
      await queryClient.invalidateQueries({ queryKey: ['live-lucky-wheel'] })
      setWheelFeedback('تم إخفاء عجلة الحظ من شاشات المستخدمين.')
    } finally {
      setWheelBusy(false)
    }
  }

  const zeroPriceCourses = courses.filter((c) => c.is_published && c.price_egp <= 0).length
  const missingBank = !bank?.vodafone_cash && !bank?.instapay && !bank?.account_number

  const missingAlerts: Array<{ text: string; to: string; cta: string }> = [
    ...(zeroPriceCourses > 0
      ? [{ text: `لديك ${zeroPriceCourses} دورة منشورة بسعر 0 ج.م تحتاج تحديد السعر`, to: '/admin/courses', cta: 'تعديل الأسعار' }]
      : []),
    ...(missingBank
      ? [{ text: 'بيانات التحويل البنكي / فودافون كاش / إنستاباي ما زالت فارغة', to: '/admin/settings', cta: 'إضافة البيانات' }]
      : []),
    ...(schedules.length === 0
      ? [{ text: 'جدول المواعيد الأسبوعي فارغ — أضف مواعيد الدورات ليظهر في حسابات الطلاب', to: '/admin/schedule', cta: 'إضافة مواعيد' }]
      : []),
    ...(products.length === 0
      ? [{ text: 'لا توجد منتجات رقمية مضافة بعد (مثل حساب Canva Pro)', to: '/admin/products', cta: 'إضافة منتج' }]
      : []),
    ...(exams.length === 0
      ? [{ text: 'لا توجد اختبارات أو شهادات مضافة بعد', to: '/admin/exams', cta: 'إضافة اختبار' }]
      : []),
  ]

  const priorityItems = useMemo(
    () => [
      {
        id: 'enrollments',
        label: 'طلبات تسجيل الدورات',
        desc: 'طلاب ينتظرون قبول الاشتراك في الدورات',
        count: counts?.enrollments ?? 0,
        to: '/admin/enrollments',
        cta: 'مراجعة الطلبات',
        icon: GraduationCap,
      },
      {
        id: 'scholarship',
        label: 'طلبات المنحة والـ VIP',
        desc: 'طلبات التحاق بالمنحة الشاملة أو باقات VIP',
        count: (counts?.scholarships ?? 0) + pendingVipSubs,
        to: '/admin/scholarship',
        cta: 'مراجعة الطلبات',
        icon: Crown,
      },
      {
        id: 'payments',
        label: 'إيصالات دفع معلقة',
        desc: 'تحويلات تحتاج مطابقة الإيصال والاعتماد',
        count: counts?.payments ?? 0,
        to: '/admin/payments',
        cta: 'مراجعة الإيصالات',
        icon: CreditCard,
      },
      {
        id: 'inbox',
        label: 'الإنبوكس واستفسارات العملاء',
        desc: 'رسائل الطلاب الجديدة وطلبات دبلومة الأطفال',
        count: inboxTotalCount,
        to: '/admin/inbox',
        cta: 'فتح الإنبوكس',
        icon: Inbox,
      },
      {
        id: 'orders',
        label: 'طلبات المنتجات والملازم',
        desc: 'أوردرات واشتراكات رقمية بانتظار التفعيل',
        count: counts?.orders ?? 0,
        to: '/admin/products',
        cta: 'مراجعة الطلبات',
        icon: ShoppingBag,
      },
      {
        id: 'certs',
        label: 'شهادات بانتظار المراجعة',
        desc: 'شهادات دولية أو بإثبات اجتياز تحتاج اعتمادك',
        count: pendingCertReviews,
        to: '/admin/exams',
        cta: 'مراجعة الشهادات',
        icon: Award,
      },
      {
        id: 'tickets',
        label: 'تذاكر الغرف المدفوعة',
        desc: 'حجوزات محاضرات مباشرة بانتظار التأكيد',
        count: pendingRoomTickets,
        to: '/admin/community',
        cta: 'مراجعة التذاكر',
        icon: Ticket,
      },
      {
        id: 'rooms',
        label: 'غرف بانتظار الاعتماد',
        desc: 'غرف محاضرات أو شهادات غرف تحتاج موافقة',
        count: pendingRooms,
        to: '/admin/community',
        cta: 'اعتماد الغرف',
        icon: Users,
      },
      {
        id: 'instructors',
        label: 'طلبات انضمام مدربين',
        desc: 'مدربون جدد قدّموا للانضمام للأكاديمية',
        count: pendingInstructors,
        to: '/admin/community',
        cta: 'مراجعة الطلبات',
        icon: UserPlus,
      },
      {
        id: 'play',
        label: 'صور تثبيت Google Play',
        desc: 'لقطات شاشة بانتظار اعتماد (+50 نقطة)',
        count: pendingPlayClaims,
        to: '#play-claims',
        cta: 'مراجعة الصور',
        icon: Smartphone,
        tabOverride: 'play_wheel' as AdminWorkspaceTab,
      },
      {
        id: 'presentations',
        label: 'طلبات العروض التقديمية',
        desc: 'إيميلات تنتظر موافقتك لفتح العرض التقديمي',
        count: pendingPresRequests,
        to: '/admin/presentations',
        cta: 'إدارة الصلاحيات',
        icon: Presentation,
      },
    ],
    [
      counts?.enrollments,
      counts?.payments,
      counts?.orders,
      counts?.scholarships,
      pendingVipSubs,
      inboxTotalCount,
      pendingCertReviews,
      pendingRoomTickets,
      pendingRooms,
      pendingInstructors,
      pendingPlayClaims,
      pendingPresRequests,
    ],
  )

  const urgentTasks = useMemo(
    () => priorityItems.filter((item) => item.count > 0).sort((a, b) => b.count - a.count),
    [priorityItems],
  )
  const quietTasks = useMemo(() => priorityItems.filter((item) => item.count === 0), [priorityItems])
  const totalPendingActions = useMemo(
    () => urgentTasks.reduce((sum, item) => sum + item.count, 0),
    [urgentTasks],
  )

  const liveFeed = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = []

    for (const p of pendingPayments.slice(0, 6)) {
      items.push({
        id: `pay-${p.id}`,
        category: 'إيصال دفع',
        badgeClass: 'bg-amber-100 text-amber-800',
        title: p.profiles?.full_name || 'طالب',
        subtitle: paymentItemTitle(p),
        meta: formatEgp(p.amount_egp),
        timestamp: p.submitted_at,
        to: '/admin/payments',
        receiptPath: p.receipt_path,
      })
    }

    for (const en of pendingEnrollments.slice(0, 6)) {
      items.push({
        id: `enr-${en.id}`,
        category: 'طلب دورة',
        badgeClass: 'bg-rose-100 text-rose-800',
        title: en.profiles?.full_name || 'طالب',
        subtitle: en.courses?.title_ar || 'دورة تدريبية',
        meta: en.courses ? formatEgp(en.courses.price_egp) : undefined,
        timestamp: en.requested_at,
        to: '/admin/enrollments',
      })
    }

    for (const ord of pendingOrders.slice(0, 6)) {
      items.push({
        id: `ord-${ord.id}`,
        category: 'أوردر منتج',
        badgeClass: 'bg-sky-100 text-sky-900',
        title: ord.buyer_name || 'عميل',
        subtitle: ord.products?.title_ar || 'منتج رقمي',
        meta: formatEgp(ord.amount_egp),
        timestamp: ord.submitted_at,
        to: '/admin/products',
        receiptPath: ord.receipt_path,
      })
    }

    for (const cert of pendingCertList.slice(0, 6)) {
      items.push({
        id: `cert-${cert.id}`,
        category: 'شهادة للمراجعة',
        badgeClass: 'bg-gold-100 text-gold-800',
        title: cert.holder_name,
        subtitle: cert.title_ar,
        meta: cert.training_hours ? `${cert.training_hours} ساعة` : undefined,
        timestamp: cert.created_at,
        to: '/admin/exams',
        receiptPath: cert.external_proof_path,
      })
    }

    for (const msg of unreadSupportMessages.slice(0, 4)) {
      const student = profiles.find((p) => p.id === msg.student_id)
      items.push({
        id: `msg-${msg.id}`,
        category: 'رسالة جديدة',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        title: student?.full_name || msg.student_email || 'طالب',
        subtitle: msg.body,
        timestamp: msg.created_at,
        to: '/admin/inbox',
      })
    }

    for (const vip of pendingVipList.slice(0, 4)) {
      const student = profiles.find((p) => p.id === vip.student_id)
      items.push({
        id: `vip-${vip.id}`,
        category: 'طلب VIP',
        badgeClass: 'bg-gold-100 text-gold-800',
        title: student?.full_name || 'طالب',
        subtitle: 'طلب اشتراك باقة VIP',
        timestamp: vip.created_at,
        to: '/admin/scholarship',
      })
    }

    for (const claim of pendingPlayList.slice(0, 4)) {
      const student = profiles.find((p) => p.id === claim.student_id)
      items.push({
        id: `play-${claim.id}`,
        category: 'Google Play',
        badgeClass: 'bg-navy-100 text-navy-800',
        title: student?.full_name || student?.phone || 'طالب',
        subtitle: 'لقطة شاشة لتثبيت التطبيق (+50 نقطة)',
        timestamp: claim.created_at,
        to: '#play-claims',
        receiptPath: claim.screenshot_path,
        tabOverride: 'play_wheel',
      })
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 12)
  }, [
    pendingPayments,
    pendingEnrollments,
    pendingOrders,
    pendingCertList,
    unreadSupportMessages,
    pendingVipList,
    pendingPlayList,
    profiles,
  ])

  const summary = summarizeRevenue(entries)
  const items = revenueByItem(entries)

  const revenueBreakdown = [
    { key: 'course', label: 'الكورسات', ...summary.bySource.course, bar: 'from-sky-400 to-navy-700' },
    { key: 'scholarship', label: 'المنحة الشاملة', ...summary.bySource.scholarship, bar: 'from-gold-400 to-amber-600' },
    { key: 'product', label: 'المنتجات الرقمية', ...summary.bySource.product, bar: 'from-emerald-400 to-emerald-600' },
    { key: 'certificate', label: 'الشهادات', ...summary.bySource.certificate, bar: 'from-rose-400 to-gold-500' },
  ]

  function exportExcel() {
    downloadExcel(
      selectedMonth ? `ept-revenue-${selectedMonth}` : `ept-revenue-${range}`,
      ['المصدر', 'البند', 'المبلغ (ج.م)', 'الطريقة', 'الاسم', 'الهاتف', 'البريد', 'الرقم المحول منه', 'تاريخ الاعتماد'],
      entries.map((e) => [
        revenueSourceLabels[e.source] ?? e.source,
        e.installment_number ? `${e.item_title} (قسط ${e.installment_number})` : e.item_title || '—',
        Number(e.amount_egp) || 0,
        paymentMethodLabels[e.method] ?? e.method,
        e.payer_name || '—',
        e.payer_phone || '—',
        e.payer_email ?? '—',
        e.sender_number || '—',
        formatDateTimeAr(e.decided_at ?? e.submitted_at),
      ]),
      'إيرادات أكاديمية EPT',
    )
  }

  const quickHeaderLinks = [
    { to: '/admin/inbox', label: 'الإنبوكس', count: inboxTotalCount, icon: Inbox },
    { to: '/admin/payments', label: 'مراجعة الدفع', count: counts?.payments ?? 0, icon: CreditCard },
    { to: '/admin/enrollments', label: 'طلبات التسجيل', count: counts?.enrollments ?? 0, icon: GraduationCap },
    { to: '/admin/exams', label: 'الشهادات والامتحانات', count: pendingCertReviews, icon: Award },
    { to: '/admin/courses', label: 'الدورات', count: 0, icon: BookOpen },
    { to: '/admin/presentations', label: 'العروض التفاعلية', count: pendingPresRequests, icon: Presentation },
    { to: '/admin/promo', label: 'أكواد الخصم والمسوّقين', count: 0, icon: Tag },
  ]

  const sectionGroups = [
    {
      title: 'الطلبات والمبيعات والمراسلات',
      items: [
        { to: '/admin/inbox', label: 'الإنبوكس واستفسارات العملاء', desc: 'رسائل الطلاب ولي الأمر دبلومة الأطفال', count: inboxTotalCount, icon: Inbox },
        { to: '/admin/payments', label: 'مراجعة الدفع والإيصالات', desc: 'مطابقة واعتماد تحويلات الطلاب', count: counts?.payments ?? 0, icon: CreditCard },
        { to: '/admin/enrollments', label: 'طلبات تسجيل الدورات', desc: 'قبول أو رفض اشتراكات الكورسات', count: counts?.enrollments ?? 0, icon: GraduationCap },
        { to: '/admin/products', label: 'المنتجات والأوردرات الرقمية', desc: 'إدارة الكتالوج وتفعيل الطلبات', count: counts?.orders ?? 0, icon: ShoppingBag },
      ],
    },
    {
      title: 'التعليم والشهادات والمجتمع',
      items: [
        { to: '/admin/courses', label: 'إدارة الأقسام والدورات', desc: 'إضافة وتعديل الدورات وربط الشهادات', count: 0, icon: BookOpen },
        { to: '/admin/presentations', label: 'العروض التقديمية التفاعلية', desc: 'كلمة السر، قبول الإيميلات، وإتاحة التنزيل', count: pendingPresRequests, icon: Presentation },
        { to: '/admin/exams', label: 'الامتحانات ومحرّر الشهادات', desc: 'بنك الأسئلة، القوالب، والساعات التدريبية', count: pendingCertReviews, icon: Award },
        { to: '/admin/scholarship', label: 'المنحة الشاملة وباقات VIP', desc: 'مراجعة الأقساط وطلبات العضوية الذهبية', count: (counts?.scholarships ?? 0) + pendingVipSubs, icon: Crown },
        { to: '/admin/community', label: 'المدربين وغرف البث المباشر', desc: 'اعتماد الغرف والتذاكر وطلبات التدريب', count: pendingRooms + pendingInstructors + pendingRoomTickets, icon: Users },
        { to: '/admin/schedule', label: 'جدول المواعيد الأسبوعي', desc: 'تنظيم مواعيد المحاضرات والقاعات', count: schedules.length === 0 ? 1 : 0, icon: Calendar },
      ],
    },
    {
      title: 'التسويق والإعدادات العامة',
      items: [
        { to: '/admin/content', label: 'الإعلانات ولوحة الشرف', desc: 'العروض، الشريط العلوي، الشركاء، التكريم', count: 0, icon: Megaphone },
        { to: '/admin/promo', label: 'أكواد الخصم والمسوّقين والإشعارات', desc: 'أكواد الخصم ورسائل التنبيه للطلاب', count: 0, icon: Tag },
        { to: '/admin/settings', label: 'الإعدادات والمستخدمين', desc: 'بيانات التحويل، الثيم، وصلاحيات الفريق', count: missingBank ? 1 : 0, icon: Settings },
        { to: '/admin/inbox#export-emails', label: 'تصدير الإيميلات (Google Play)', desc: 'استخراج قائمة إيميلات المختبرين والطلاب', count: 0, icon: Download },
      ],
    },
  ]

  const workspaceTabs: Array<{ id: AdminWorkspaceTab; label: string; count?: number; icon: typeof Bell }> = [
    { id: 'focus', label: 'المهام والإشعارات الحية', count: totalPendingActions, icon: Bell },
    { id: 'revenue', label: 'الإيرادات والتقارير', icon: TrendingUp },
    { id: 'play_wheel', label: 'Google Play وعجلة الحظ', count: pendingPlayClaims, icon: Sparkles },
    { id: 'sections', label: 'كل أقسام الإدارة', icon: LayoutGrid },
  ]

  return (
    <div className="space-y-6">
      {/* Executive Command Header */}
      <section className="rounded-3xl border border-gold-300/40 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 p-5 text-white shadow-lift sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-white sm:text-2xl">لوحة قيادة الإدارة</h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                  totalPendingActions > 0
                    ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/50'
                    : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                }`}
              >
                {totalPendingActions > 0 ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-rose-400 animate-ping" />
                    <span>{totalPendingActions} مهمة بانتظار قرارك</span>
                  </>
                ) : (
                  <>
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>كل المهام منجزة</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-navy-200 sm:text-sm">
              ركّز على الطلبات والرسائل الجديدة فور وصولها، وتابع الإيرادات وأقسام الأكاديمية من مكان واحد.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshAll}
              className="surface-dark-only inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-gold-400 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'جاري التحديث...' : 'تحديث الآن'}</span>
            </button>
            <ButtonLink to="/admin/inbox#export-emails" variant="gold" size="sm">
              <Download className="h-3.5 w-3.5" />
              تصدير الإيميلات
            </ButtonLink>
          </div>
        </div>

        {/* Clean Inline Quick Links (no overlapping corner badges) */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {quickHeaderLinks.map((lnk) => {
            const Icon = lnk.icon
            const hasAlert = lnk.count > 0
            return (
              <Link
                key={lnk.to}
                to={lnk.to}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  hasAlert
                    ? 'bg-rose-500/20 text-white ring-1 ring-rose-400/50 hover:bg-rose-500/30'
                    : 'bg-white/8 text-navy-100 ring-1 ring-white/12 hover:bg-white/15 hover:text-gold-300'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${hasAlert ? 'text-rose-300' : 'text-gold-400'}`} />
                <span>{lnk.label}</span>
                {hasAlert && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {lnk.count > 99 ? '+99' : lnk.count}
                  </span>
                )}
              </Link>
            )
          })}
        </div>

        {/* Quick 360° User Lookup Bar */}
        <div className="mt-4 border-t border-white/10 pt-4 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-gold-400" />
            <input
              type="search"
              value={quickUserQuery}
              onChange={(e) => setQuickUserQuery(e.target.value)}
              placeholder="استعلام سريع عن أي طالب أو مستخدم (الاسم أو الهاتف) لعرض دوراته وشهاداته ومنتجاته وغرفه ومراسلته..."
              className="w-full rounded-xl border border-white/20 bg-white/10 py-2.5 pr-9 pl-3 text-xs text-white placeholder:text-navy-200 focus:border-gold-400 focus:outline-none sm:text-sm"
            />
          </div>
          {quickUserQuery.trim() !== '' && (
            quickUserMatches.length === 0 ? (
              <p className="text-xs text-navy-200">لا يوجد مستخدم مطابق لـ «{quickUserQuery.trim()}».</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {quickUserMatches.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setInspectedUser(u)
                      setQuickUserQuery('')
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-gold-300/40 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:border-gold-300 hover:bg-white/20"
                  >
                    <Eye className="h-3.5 w-3.5 text-gold-400" />
                    <span>{u.full_name || 'مستخدم'}</span>
                    {u.phone && <span className="text-[10px] text-navy-200" dir="ltr">{u.phone}</span>}
                  </button>
                ))}
              </div>
            )
          )}
        </div>
      </section>

      {/* 4 Crisp Executive KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('focus')}
          className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-right shadow-soft transition hover:-translate-y-0.5 ${
            totalPendingActions > 0
              ? 'border-rose-400/80 bg-rose-50/60'
              : 'border-navy-100 bg-white'
          }`}
        >
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              totalPendingActions > 0 ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <Bell className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-navy-600">مهام تحتاج قرارك</p>
            <p className={`text-2xl font-extrabold tabular-nums ${totalPendingActions > 0 ? 'text-rose-700' : 'text-navy-950'}`}>
              {totalPendingActions}
            </p>
            <p className="text-[11px] text-navy-500">
              {urgentTasks.length > 0 ? `في ${urgentTasks.length} أقسام نشطة` : 'لا توجد طلبات معلقة'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('revenue')}
          className="flex flex-col items-start gap-2 rounded-2xl border border-gold-300/75 bg-gold-50/70 p-4 text-right shadow-soft transition hover:-translate-y-0.5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-950 text-gold-400">
            <TrendingUp className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-navy-700">
              إيرادات ({selectedMonth || revenueRangeLabels[range]})
            </p>
            <p className="text-xl font-extrabold tabular-nums text-navy-950 sm:text-2xl">
              {formatEgp(summary.total)}
            </p>
            <p className="text-[11px] text-navy-600">{summary.count} عملية معتمدة</p>
          </div>
        </button>

        <div className="flex flex-col items-start gap-2 rounded-2xl border border-navy-100 bg-white p-4 text-right shadow-soft">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
            <Users className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-navy-500">إجمالي الطلاب</p>
            <p className="text-2xl font-extrabold tabular-nums text-navy-950">{counts?.students ?? 0}</p>
            <p className="text-[11px] text-navy-400">{courses.length} دورة مسجلة بالنظام</p>
          </div>
        </div>

        <Link
          to="/admin/exams"
          className="flex flex-col items-start gap-2 rounded-2xl border border-navy-100 bg-white p-4 text-right shadow-soft transition hover:-translate-y-0.5 hover:border-gold-400"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-50 text-gold-600">
            <Award className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold text-navy-500">الامتحانات والشهادات</p>
            <p className="text-2xl font-extrabold tabular-nums text-navy-950">{certs.length}</p>
            <p className="text-[11px] text-navy-500">
              {exams.length} اختبار • {pendingCertReviews} شهادة للمراجعة
            </p>
          </div>
        </Link>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-navy-100 bg-white p-1.5 shadow-soft">
        {workspaceTabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
                active ? 'text-navy-950' : 'text-navy-600 hover:bg-navy-50 hover:text-navy-900'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-workspace-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gold-400 shadow-xs"
                />
              )}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10">{tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span
                  className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                    active ? 'bg-navy-950 text-gold-300' : 'bg-rose-600 text-white'
                  }`}
                >
                  {tab.count > 99 ? '+99' : tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === 'focus' && (
          <motion.div
            key="tab-focus"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-5"
          >
            {/* Readiness / Missing items strip */}
            {missingAlerts.length > 0 && (
              <div className="overflow-hidden rounded-2xl border border-amber-300 bg-amber-50/80">
                <button
                  type="button"
                  onClick={() => setShowMissingAlerts((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-right text-amber-950"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold sm:text-sm">
                    <AlertCircle className="h-4.5 w-4.5 shrink-0 text-amber-600" />
                    <span>تنبيهات الجاهزية ({missingAlerts.length} عنصر ناقص يحتاج إكماله)</span>
                  </div>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showMissingAlerts ? 'rotate-180' : ''}`} />
                </button>
                {showMissingAlerts && (
                  <div className="space-y-2 border-t border-amber-200/70 px-4 py-3">
                    {missingAlerts.map((alert) => (
                      <div
                        key={alert.text}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium text-navy-900"
                      >
                        <span>{alert.text}</span>
                        <ButtonLink to={alert.to} size="sm" variant="gold">
                          {alert.cta}
                        </ButtonLink>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Main 2-column Focus Grid */}
            <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              {/* Urgent Action Queue */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-navy-950 sm:text-lg">
                    أولوياتك العاجلة الآن
                  </h2>
                  <span className="text-xs font-semibold text-navy-500">
                    مرتّبة من الأكثر ازدحاماً
                  </span>
                </div>

                {urgentTasks.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {urgentTasks.map((task) => {
                      const Icon = task.icon
                      return (
                        <div
                          key={task.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-rose-400/80 bg-rose-50/60 p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
                                <Icon className="h-5 w-5" />
                              </span>
                              <div>
                                <p className="text-sm font-extrabold text-navy-950">{task.label}</p>
                                <p className="text-[11px] leading-snug text-navy-600">{task.desc}</p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-xl bg-rose-600 px-2.5 py-1 text-base font-black tabular-nums text-white shadow-xs">
                              {task.count}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                              <span className="h-2 w-2 rounded-full bg-rose-600 animate-ping" />
                              يتطلب قراراً
                            </span>
                            {task.tabOverride ? (
                              <Button
                                size="sm"
                                variant="gold"
                                onClick={() => setActiveTab(task.tabOverride!)}
                              >
                                {task.cta}
                                <ArrowLeft className="h-3.5 w-3.5" />
                              </Button>
                            ) : (
                              <ButtonLink to={task.to} size="sm" variant="gold">
                                {task.cta}
                                <ArrowLeft className="h-3.5 w-3.5" />
                              </ButtonLink>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <Card className="flex flex-col items-center justify-center gap-2 border-emerald-200 bg-emerald-50/70 py-10 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                    <p className="text-base font-extrabold text-emerald-950">
                      ممتاز! لا توجد مهام معلقة حالياً
                    </p>
                    <p className="text-xs text-emerald-800">
                      كل الطلبات والإيصالات والرسائل تمت مراجعتها بنجاح.
                    </p>
                  </Card>
                )}

                {/* Calm Quiet Queues (0 count) */}
                {quietTasks.length > 0 && (
                  <div className="rounded-2xl border border-navy-100 bg-white p-4 shadow-soft">
                    <button
                      type="button"
                      onClick={() => setShowQuietCards((v) => !v)}
                      className="flex w-full items-center justify-between gap-2 text-right"
                    >
                      <span className="text-xs font-bold text-navy-600">
                        الأقسام الهادئة ({quietTasks.length} أقسام بدون مهام معلقة)
                      </span>
                      <ChevronDown className={`h-4 w-4 text-navy-400 transition-transform ${showQuietCards ? 'rotate-180' : ''}`} />
                    </button>

                    <div className={`mt-3 ${showQuietCards ? 'grid gap-2 sm:grid-cols-2' : 'flex flex-wrap gap-1.5'}`}>
                      {quietTasks.map((task) => {
                        const Icon = task.icon
                        const inner = showQuietCards ? (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50/40 px-3 py-2.5 text-xs transition hover:border-gold-400">
                            <span className="inline-flex items-center gap-2 font-semibold text-navy-800">
                              <Icon className="h-3.5 w-3.5 text-navy-500" />
                              {task.label}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-navy-400">0</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-navy-100 bg-navy-50/50 px-3 py-1 text-[11px] font-semibold text-navy-600 transition hover:border-gold-400 hover:text-navy-900">
                            <Icon className="h-3 w-3 text-navy-400" />
                            {task.label}
                            <span className="text-emerald-600">✓</span>
                          </span>
                        )

                        return task.tabOverride ? (
                          <button key={task.id} type="button" onClick={() => setActiveTab(task.tabOverride!)}>
                            {inner}
                          </button>
                        ) : (
                          <Link key={task.id} to={task.to}>
                            {inner}
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Live Incoming Requests & Activity Feed */}
              <Card className="flex h-fit flex-col gap-4 border-navy-100">
                <div className="flex items-center justify-between gap-2 border-b border-navy-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-navy-950 text-gold-400">
                      <Clock className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-extrabold text-navy-950">أحدث الطلبات والإشعارات الحية</h2>
                      <p className="text-[11px] text-navy-500">آخر ما أرسله الطلاب والعملاء الآن</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-bold text-navy-700">
                    {liveFeed.length}
                  </span>
                </div>

                {liveFeed.length === 0 ? (
                  <EmptyState
                    title="لا توجد إشعارات أو طلبات جديدة الآن"
                    description="ستظهر هنا فوراً أي طلبات دورات أو أوردرات منتجات أو إيصالات دفع أو رسائل طلاب جديدة."
                    className="py-8"
                  />
                ) : (
                  <div className="max-h-[460px] space-y-2.5 overflow-y-auto pl-1">
                    {liveFeed.map((ev) => (
                      <div
                        key={ev.id}
                        className="space-y-2 rounded-2xl border border-navy-100 bg-navy-50/40 p-3 text-xs transition hover:border-gold-400/70"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${ev.badgeClass}`}>
                            {ev.category}
                          </span>
                          <span className="text-[10px] text-navy-400">
                            {formatDateTimeAr(ev.timestamp)}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          <p className="font-extrabold text-navy-950">{ev.title}</p>
                          <p className="line-clamp-2 text-[11px] text-navy-600">
                            {ev.subtitle}
                            {ev.meta ? ` — ${ev.meta}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {ev.receiptPath && (
                            <button
                              type="button"
                              onClick={() => void openReceipt(ev.receiptPath!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 hover:border-gold-400"
                            >
                              <Eye className="h-3 w-3" />
                              معاينة المرفق
                            </button>
                          )}
                          {ev.tabOverride ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab(ev.tabOverride!)}
                              className="inline-flex items-center gap-1 rounded-lg bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-navy-950 hover:bg-gold-300"
                            >
                              مراجعة الآن
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                          ) : (
                            <Link
                              to={ev.to}
                              className="inline-flex items-center gap-1 rounded-lg bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-navy-950 hover:bg-gold-300"
                            >
                              مراجعة الآن
                              <ArrowLeft className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </motion.div>
        )}

        {activeTab === 'revenue' && (
          <motion.section
            key="tab-revenue"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-5"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-soft">
              <div>
                <h2 className="text-lg font-extrabold text-navy-950">تقرير الإيرادات المعتمدة</h2>
                <p className="text-xs text-navy-500">اختر الفترة أو الشهر لتصفية الإيرادات أو تصديرها Excel.</p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <Select
                  label="الفترة"
                  value={range}
                  onChange={(e) => {
                    setRange(e.target.value as RevenueRange)
                    setSelectedMonth('')
                  }}
                  options={Object.entries(revenueRangeLabels).map(([value, label]) => ({ value, label }))}
                  className="w-36"
                />
                <Input
                  label="أو اختر شهراً معيناً"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  dir="ltr"
                  className="w-44"
                />
                {selectedMonth && (
                  <Button size="sm" variant="outline" onClick={() => setSelectedMonth('')}>
                    إلغاء الشهر
                  </Button>
                )}
                <Button size="md" variant="gold" onClick={exportExcel} disabled={entries.length === 0}>
                  <Download className="h-4 w-4" />
                  تصدير Excel
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Card tone="gold" className="space-y-1">
                <p className="text-xs text-navy-700">
                  الإجمالي ({selectedMonth || revenueRangeLabels[range]})
                </p>
                <p className="text-2xl font-extrabold text-navy-950">{formatEgp(summary.total)}</p>
                <p className="text-xs text-navy-600">{summary.count} عملية</p>
              </Card>
              {revenueBreakdown.map((src) => {
                const pct = summary.total > 0 ? Math.round((src.total / summary.total) * 100) : 0
                return (
                  <Card key={src.key} className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-navy-500">{src.label}</span>
                      <span className="font-bold text-navy-700 tabular-nums">{pct}%</span>
                    </div>
                    <p className="text-xl font-extrabold text-navy-950">{formatEgp(src.total)}</p>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-navy-100">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className={`h-full rounded-full bg-gradient-to-l ${src.bar}`}
                      />
                    </div>
                    <p className="text-[11px] text-navy-400">{src.count} عملية</p>
                  </Card>
                )
              })}
            </div>

            {items.length > 0 && (
              <Card className="space-y-3">
                <h3 className="text-sm font-bold text-navy-900">التحصيل حسب كل بند</h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between rounded-xl bg-navy-50/70 px-3 py-2 text-xs">
                      <span className="truncate font-medium text-navy-900">
                        {revenueSourceLabels[item.source]} — {item.title} ({item.count})
                      </span>
                      <strong className="shrink-0 text-navy-950">{formatEgp(item.total)}</strong>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {isLoading ? (
              <p className="text-sm text-navy-500">جاري تحميل الإيرادات...</p>
            ) : entries.length === 0 ? (
              <EmptyState
                title="لا توجد إيرادات معتمدة في هذه الفترة"
                description="جرّب تغيير الفترة الزمنية أو مراجعة إيصالات الدفع المعلقة في تبويب المهام."
              />
            ) : (
              <Table<RevenueEntry>
                data={entries}
                getRowKey={(r) => `${r.source}-${r.id}`}
                columns={[
                  { key: 'source', header: 'المصدر', render: (r) => revenueSourceLabels[r.source] },
                  {
                    key: 'item',
                    header: 'البند',
                    render: (r) =>
                      r.installment_number ? `${r.item_title} (قسط ${r.installment_number})` : r.item_title,
                  },
                  { key: 'payer', header: 'الدافع', render: (r) => r.payer_name },
                  { key: 'amount', header: 'المبلغ', render: (r) => formatEgp(r.amount_egp) },
                  { key: 'method', header: 'الطريقة', render: (r) => paymentMethodLabels[r.method] },
                  { key: 'sender', header: 'المحول منه', render: (r) => <span dir="ltr">{r.sender_number || '—'}</span> },
                  { key: 'date', header: 'تاريخ الاعتماد', render: (r) => formatDateTimeAr(r.decided_at) },
                  {
                    key: 'contact',
                    header: 'تواصل',
                    render: (r) => {
                      const phone = r.payer_phone || r.sender_number
                      const wa = phone
                        ? whatsappLink(
                            phone,
                            `مرحباً ${r.payer_name}، بخصوص (${r.item_title || revenueSourceLabels[r.source]}) في أكاديمية EPT.`,
                          )
                        : null
                      const matchedProfile = profiles.find(
                        (p) =>
                          (r.payer_phone && p.phone === r.payer_phone) ||
                          (r.payer_name && p.full_name.trim() === r.payer_name.trim()),
                      )
                      return (
                        <div className="flex flex-wrap gap-1.5">
                          {matchedProfile && (
                            <Button
                              size="sm"
                              variant="gold"
                              onClick={() => {
                                setChatTarget({
                                  studentId: matchedProfile.id,
                                  name: r.payer_name,
                                  item: r.item_title || revenueSourceLabels[r.source],
                                })
                                setChatBody('')
                                setChatSent('')
                              }}
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              شات
                            </Button>
                          )}
                          {wa && (
                            <a
                              href={wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              واتساب
                            </a>
                          )}
                        </div>
                      )
                    },
                  },
                  {
                    key: 'actions',
                    header: 'حذف',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant="danger"
                        loading={deleteRevenue.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `هل تريد حذف هذه العملية (${r.item_title || revenueSourceLabels[r.source]} - ${formatEgp(r.amount_egp)}) من الحسابات؟`,
                            )
                          ) {
                            deleteRevenue.mutate({ id: r.id, source: r.source })
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </motion.section>
        )}

        {activeTab === 'play_wheel' && (
          <motion.section
            key="tab-play"
            id="play-claims"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="grid gap-6 lg:grid-cols-2"
          >
            <Card className="space-y-4 border-2 border-gold-300/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-gold-600" />
                  <h2 className="text-base font-bold text-navy-900">
                    مراجعة صور تثبيت التطبيق من Google Play (+50 نقطة)
                  </h2>
                </div>
                {pendingPlayClaims > 0 && (
                  <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                    {pendingPlayClaims} معلق
                  </span>
                )}
              </div>
              {playClaims.length === 0 ? (
                <EmptyState
                  title="لا توجد طلبات تثبيت حالياً"
                  description="عندما يرسل أي طالب صورة تثبيت من Google Play ستظهر هنا للمراجعة."
                  className="py-8"
                />
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pl-1">
                  {playClaims.map((claim) => {
                    const student = profiles.find((p) => p.id === claim.student_id)
                    return (
                      <div
                        key={claim.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs ${
                          claim.status === 'pending'
                            ? 'border-amber-300 bg-amber-50/70'
                            : claim.status === 'approved'
                              ? 'border-emerald-200 bg-emerald-50/50'
                              : 'border-rose-200 bg-rose-50/50'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-navy-950">{student?.full_name || student?.phone || 'طالب'}</p>
                          {student?.phone && (
                            <p className="text-[11px] text-navy-500" dir="ltr">
                              {student.phone}
                            </p>
                          )}
                          <p className="text-[11px] text-navy-600">{formatDateTimeAr(claim.created_at)}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void openReceipt(claim.screenshot_path)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            معاينة الصورة
                          </Button>
                          {claim.status === 'pending' ? (
                            <>
                              <Button
                                size="sm"
                                variant="gold"
                                loading={claimBusyId === claim.id}
                                onClick={() => handleDecidePlayClaim(claim, true)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                اعتماد (+50 نقطة)
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                loading={claimBusyId === claim.id}
                                onClick={() => handleDecidePlayClaim(claim, false)}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                رفض
                              </Button>
                            </>
                          ) : (
                            <span
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                                claim.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {claim.status === 'approved' ? 'معتمد (+50 نقطة)' : 'مرفوض'}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>

            <Card className="space-y-4 border-2 border-navy-200">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-gold-600" />
                  <h2 className="text-base font-bold text-navy-900">عجلة الحظ المباشرة (سحب Cloud AI)</h2>
                </div>
                {latestWheelDraw && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    آخر سحب: {latestWheelDraw.winner_name}
                  </span>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="عنوان السحب المباشر"
                  value={wheelTitle}
                  onChange={(e) => setWheelTitle(e.target.value)}
                />
                <Input
                  label="الجائزة المعروضة"
                  value={wheelPrize}
                  onChange={(e) => setWheelPrize(e.target.value)}
                />
                <Input
                  label="مدة دوران العجلة (بالثواني)"
                  type="number"
                  min={5}
                  max={300}
                  dir="ltr"
                  value={wheelDuration}
                  onChange={(e) => setWheelDuration(e.target.value)}
                />
                <Select
                  label="طريقة اختيار الفائز"
                  value={wheelWinnerMode}
                  onChange={(e) => setWheelWinnerMode(e.target.value as 'weighted' | 'manual')}
                  options={[
                    { value: 'weighted', label: 'عشوائي موزون (الأعلى نقاطاً فرصته أكبر)' },
                    { value: 'manual', label: 'تحديد الفائز مسبقاً (يظهر كسحب مباشر)' },
                  ]}
                />
              </div>
              {wheelWinnerMode === 'manual' && (
                <Select
                  label="اختر الطالب الفائز (من القائمة أو بالإيميل)"
                  value={wheelManualWinnerId}
                  onChange={(e) => setWheelManualWinnerId(e.target.value)}
                  options={[
                    { value: '', label: '— اختر الطالب الفائز —' },
                    ...profiles
                      .filter((p) => p.role === 'student')
                      .map((p) => ({
                        value: p.id,
                        label: `${p.full_name || 'طالب'} (${p.phone || 'بدون هاتف'}) — ${p.points ?? 0} نقطة`,
                      })),
                  ]}
                />
              )}
              {wheelFeedback && (
                <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">{wheelFeedback}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="gold" loading={wheelBusy} onClick={handleStartLiveWheel}>
                  <Sparkles className="h-4 w-4" />
                  بدء السحب المباشر الآن أمام الجميع
                </Button>
                {latestWheelDraw && (
                  <Button variant="outline" loading={wheelBusy} onClick={handleArchiveWheel}>
                    إخفاء السحب الحالي من الموقع
                  </Button>
                )}
              </div>
            </Card>
          </motion.section>
        )}

        {activeTab === 'sections' && (
          <motion.section
            key="tab-sections"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-6"
          >
            {sectionGroups.map((group) => (
              <div key={group.title} className="space-y-3">
                <h2 className="text-sm font-extrabold text-navy-900 sm:text-base">{group.title}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((sec) => {
                    const Icon = sec.icon
                    const hasCount = sec.count > 0
                    return (
                      <Link
                        key={sec.to}
                        to={sec.to}
                        className={`group flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift ${
                          hasCount
                            ? 'border-rose-400/70 bg-rose-50/50'
                            : 'border-navy-100 bg-white hover:border-gold-400'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                              hasCount
                                ? 'bg-rose-600 text-white'
                                : 'bg-navy-50 text-navy-800 group-hover:bg-gold-400 group-hover:text-navy-950'
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <div className="space-y-0.5">
                            <p className="text-sm font-extrabold text-navy-950">{sec.label}</p>
                            <p className="text-[11px] leading-snug text-navy-500">{sec.desc}</p>
                          </div>
                        </div>
                        {hasCount ? (
                          <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-extrabold text-white">
                            {sec.count > 99 ? '+99' : sec.count}
                          </span>
                        ) : (
                          <ArrowLeft className="h-4 w-4 shrink-0 text-navy-400 transition group-hover:-translate-x-0.5 group-hover:text-gold-600" />
                        )}
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Student Chat Modal */}
      {chatTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs"
          onClick={() => setChatTarget(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-950">مراسلة {chatTarget.name}</h3>
              <button
                type="button"
                onClick={() => setChatTarget(null)}
                className="rounded-xl px-2 py-1 text-xs font-bold text-navy-500 hover:bg-navy-100"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-navy-500">بخصوص: {chatTarget.item}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!user || !chatBody.trim()) return
                await sendReply.mutateAsync({
                  adminId: user.id,
                  studentId: chatTarget.studentId,
                  body: chatBody.trim(),
                })
                setChatBody('')
                setChatSent('تم إرسال الرسالة للطالب في شات الموقع وإشعاره بنجاح ✓')
              }}
              className="space-y-3"
            >
              <Textarea
                label="نص الرسالة (يمكنك وضع روابط واتساب / تليجرام / بيانات الحساب)"
                rows={3}
                required
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
              />
              {chatSent && <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">{chatSent}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setChatTarget(null)}>
                  إغلاق
                </Button>
                <Button type="submit" variant="gold" loading={sendReply.isPending}>
                  إرسال في الشات
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <AdminUserInspectorModal user={inspectedUser} onClose={() => setInspectedUser(null)} />
    </div>
  )
}
