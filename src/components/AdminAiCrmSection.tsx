import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  MessageSquareHeart,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { runAdminPlatformHealthAudit, type PlatformHealthReport } from '@/features/admin/usePlatformHealthAudit'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import { useAllProfiles } from '@/features/profile/useProfile'
import { supabase } from '@/lib/supabase'
import { formatDateTimeAr, whatsappLink } from '@/lib/utils'
import type { AiChatLog, AiFollowup } from '@/types/db'

interface AdminAiCrmSectionProps {
  onOpenStudentChat?: (studentId: string) => void
}

export function AdminAiCrmSection({ onOpenStudentChat }: AdminAiCrmSectionProps) {
  const { user, isAdmin } = useAuth()
  const queryClient = useQueryClient()
  const { data: profiles = [] } = useAllProfiles(isAdmin)
  const { data: courses = [] } = useCourses(true)

  const [geminiStatus, setGeminiStatus] = useState<'checking' | 'active' | 'error' | 'missing'>('checking')
  const [geminiDiag, setGeminiDiag] = useState('')
  const [geminiModel, setGeminiModel] = useState('')
  const [digestRange, setDigestRange] = useState<'24h' | '7d' | '30d'>('7d')
  const [digestText, setDigestText] = useState('')
  const [digestLoading, setDigestLoading] = useState(false)
  const [dispatching, setDispatching] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState('')
  const [logFilter, setLogFilter] = useState<'escalated' | 'all'>('escalated')
  const [customDaysMap, setCustomDaysMap] = useState<Record<string, string>>({})
  const [healthReport, setHealthReport] = useState<PlatformHealthReport | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)

  async function handleRunHealthAudit() {
    setHealthLoading(true)
    try {
      const report = await runAdminPlatformHealthAudit()
      setHealthReport(report)
    } finally {
      setHealthLoading(false)
    }
  }

  // Feedback campaign form
  const [fbTarget, setFbTarget] = useState<'all' | 'course' | 'single'>('all')
  const [fbCourseId, setFbCourseId] = useState('')
  const [fbStudentId, setFbStudentId] = useState('')
  const [fbTopic, setFbTopic] = useState('')
  const [fbInstruction, setFbInstruction] = useState('')
  const [fbDelayDays, setFbDelayDays] = useState('0')

  const { data: logs = [] } = useQuery({
    queryKey: ['admin', 'ai-chat-logs'],
    enabled: isAdmin,
    refetchInterval: 15000,
    queryFn: async (): Promise<AiChatLog[]> => {
      const { data, error } = await supabase
        .from('ai_chat_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150)
      if (error) return []
      return data as AiChatLog[]
    },
  })

  const { data: followups = [] } = useQuery({
    queryKey: ['admin', 'ai-followups'],
    enabled: isAdmin,
    refetchInterval: 15000,
    queryFn: async (): Promise<AiFollowup[]> => {
      const { data, error } = await supabase
        .from('ai_followups')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150)
      if (error) return []
      return data as AiFollowup[]
    },
  })

  const { data: allEnrollments = [] } = useQuery({
    queryKey: ['admin', 'all-enrollments-mini'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('enrollments')
        .select('student_id, course_id, status, courses(title_ar)')
      if (error) return []
      return (data ?? []) as unknown as Array<{
        student_id: string
        course_id: string
        status: string
        courses?: { title_ar: string } | null
      }>
    },
  })

  async function getToken() {
    const { data } = await supabase.auth.getSession()
    return data?.session?.access_token ?? ''
  }

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    getToken()
      .then((token) =>
        fetch('/api/assistant-digest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ action: 'status' }),
        }),
      )
      .then(async (resp) => {
        if (!resp.ok) return { geminiConfigured: false }
        return resp.json().catch(() => ({ geminiConfigured: false }))
      })
      .then((json) => {
        if (cancelled) return
        if (!json?.geminiConfigured) {
          setGeminiStatus('missing')
          setGeminiDiag('')
          setGeminiModel('')
        } else if (json?.geminiWorking === false) {
          setGeminiStatus('error')
          setGeminiDiag(String(json?.diagnosticError || 'فشل الاتصال بنموذج Gemini'))
          setGeminiModel('')
        } else {
          setGeminiStatus('active')
          setGeminiDiag('')
          setGeminiModel(String(json?.modelUsed || ''))
        }
      })
      .catch(() => {
        if (!cancelled) setGeminiStatus('missing')
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  const resolveEscalation = useMutation({
    mutationFn: async (logId: string) => {
      const { error } = await supabase
        .from('ai_chat_logs')
        .update({ escalation_resolved: true })
        .eq('id', logId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'ai-chat-logs'] }),
  })

  const cancelFollowup = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ai_followups')
        .update({ status: 'cancelled' })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'ai-followups'] }),
  })

  async function dispatchFollowups(followupIds?: string[]) {
    setDispatching(true)
    try {
      const token = await getToken()
      const resp = await fetch('/api/assistant-dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ followupIds: followupIds ?? [] }),
      })
      const json = await resp.json().catch(() => ({}))
      queryClient.invalidateQueries({ queryKey: ['admin', 'ai-followups'] })
      queryClient.invalidateQueries({ queryKey: ['support-messages'] })
      setFeedbackMsg(
        `تم إرسال ${Number(json?.dispatched) || 0} رسالة متابعة / فيدباك إلى إشعارات الطلاب بنجاح ✓`,
      )
      setTimeout(() => setFeedbackMsg(''), 4000)
    } finally {
      setDispatching(false)
    }
  }

  async function scheduleLeadFollowup(params: { userId: string; topic: string; days: number }) {
    const scheduledFor = new Date(Date.now() + Math.max(0, params.days) * 24 * 3600 * 1000).toISOString()
    const { data, error } = await supabase
      .from('ai_followups')
      .insert({
        user_id: params.userId,
        kind: 'followup',
        topic: params.topic,
        scheduled_for: scheduledFor,
        status: 'scheduled',
        created_by: user?.id ?? null,
      })
      .select('id')
      .single()
    if (error) return
    queryClient.invalidateQueries({ queryKey: ['admin', 'ai-followups'] })
    if (params.days <= 0 && data?.id) {
      await dispatchFollowups([data.id])
    } else {
      setFeedbackMsg(`تمت جدولة المتابعة بعد ${params.days} يوم بنجاح ✓`)
      setTimeout(() => setFeedbackMsg(''), 3500)
    }
  }

  async function launchFeedbackCampaign() {
    let targetIds: string[] = []
    if (fbTarget === 'all') {
      targetIds = profiles.filter((p) => p.role === 'student').slice(0, 50).map((p) => p.id)
    } else if (fbTarget === 'course' && fbCourseId) {
      targetIds = Array.from(
        new Set(
          allEnrollments
            .filter((e) => e.course_id === fbCourseId && e.status === 'approved')
            .map((e) => e.student_id),
        ),
      )
    } else if (fbTarget === 'single' && fbStudentId) {
      targetIds = [fbStudentId]
    }
    if (targetIds.length === 0) {
      setFeedbackMsg('لا يوجد طلاب مطابقون للاختيار.')
      return
    }
    const days = Math.max(0, Number(fbDelayDays) || 0)
    const scheduledFor = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString()
    const selectedCourseTitle =
      fbTarget === 'course' ? courses.find((c) => c.id === fbCourseId)?.title_ar ?? '' : ''

    const { data, error } = await supabase
      .from('ai_followups')
      .insert(
        targetIds.map((uid) => ({
          user_id: uid,
          kind: 'feedback' as const,
          topic: fbTopic.trim() || selectedCourseTitle || 'تجربتك في أكاديمية EPT',
          custom_instruction: fbInstruction.trim(),
          scheduled_for: scheduledFor,
          status: 'scheduled' as const,
          created_by: user?.id ?? null,
        })),
      )
      .select('id')
    if (error) return
    queryClient.invalidateQueries({ queryKey: ['admin', 'ai-followups'] })
    if (days <= 0 && data && data.length > 0) {
      await dispatchFollowups(data.map((r) => r.id))
    } else {
      setFeedbackMsg(`تمت جدولة طلب الفيدباك لـ ${targetIds.length} طالب بعد ${days} يوم ✓`)
      setTimeout(() => setFeedbackMsg(''), 3500)
    }
    setFbTopic('')
    setFbInstruction('')
  }

  async function generateDigest() {
    setDigestLoading(true)
    setDigestText('')
    try {
      const token = await getToken()
      const resp = await fetch('/api/assistant-digest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'digest', range: digestRange }),
      })
      const json = await resp.json().catch(() => ({}))
      if (!json?.geminiConfigured) {
        setGeminiStatus('missing')
        setGeminiDiag('')
        setGeminiModel('')
      } else if (json?.geminiWorking === false) {
        setGeminiStatus('error')
        setGeminiDiag(String(json?.diagnosticError || 'فشل الاتصال بنموذج Gemini'))
        setGeminiModel('')
      } else {
        setGeminiStatus('active')
        setGeminiDiag('')
        if (json?.modelUsed) setGeminiModel(String(json.modelUsed))
      }
      setDigestText(json?.digest || json?.error || 'تعذر توليد الملخص حالياً.')
    } finally {
      setDigestLoading(false)
    }
  }

  const unresolvedEscalations = useMemo(
    () => logs.filter((l) => l.escalated && !l.escalation_resolved),
    [logs],
  )

  const dueFollowups = useMemo(
    () =>
      followups.filter(
        (f) => f.status === 'scheduled' && new Date(f.scheduled_for).getTime() <= Date.now(),
      ),
    [followups],
  )

  // Detect signed-in users who asked about a specific item/course and haven't enrolled yet
  const silentLeads = useMemo(() => {
    const activeFollowupUserIds = new Set(
      followups.filter((f) => f.kind === 'followup' && f.status === 'scheduled').map((f) => f.user_id),
    )
    const enrolledSet = new Set(
      allEnrollments
        .filter((e) => e.status === 'approved' || e.status === 'pending')
        .map((e) => e.student_id),
    )
    const byUser = new Map<string, { userId: string; name: string; phone: string; item: string; lastAt: string }>()
    for (const log of logs) {
      if (!log.user_id || !log.interested_item?.trim()) continue
      if (byUser.has(log.user_id)) continue
      if (activeFollowupUserIds.has(log.user_id)) continue
      if (enrolledSet.has(log.user_id) && log.detected_intent !== 'pricing_hesitation') continue
      const p = profiles.find((u) => u.id === log.user_id)
      byUser.set(log.user_id, {
        userId: log.user_id,
        name: p?.full_name || log.visitor_name || 'طالب',
        phone: p?.phone || log.visitor_phone || '',
        item: log.interested_item.trim(),
        lastAt: log.created_at,
      })
    }
    return Array.from(byUser.values()).slice(0, 12)
  }, [logs, followups, allEnrollments, profiles])

  const repliedFeedbacks = useMemo(
    () => followups.filter((f) => f.kind === 'feedback' && f.status === 'replied'),
    [followups],
  )

  const displayedLogs = logFilter === 'escalated' ? logs.filter((l) => l.escalated) : logs.slice(0, 30)
  const urgentCount = unresolvedEscalations.length + dueFollowups.length

  return (
    <div id="ai-crm">
      <CollapsibleSection
        title="المساعد الذكي (ملخص الزوار، المتابعات الصامتة، الفيدباك)"
        subtitle="إدارة مبيعات الـ AI: الأسئلة المصعّدة، من سأل وسكت، جدولة الرجوع، وحملات الفيدباك"
        icon={<Bot className="h-5 w-5" />}
        badge={`${logs.length} محادثة`}
        urgentCount={urgentCount}
        urgentLabel="تحتاج متابعة"
        defaultOpen={typeof window !== 'undefined' && window.location.hash === '#ai-crm'}
      >
        <div className="space-y-5">
          {/* Status bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {geminiStatus === 'active' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Gemini AI مفعّل وشغّال لايف{geminiModel ? ` (${geminiModel})` : ''} ✓
                </span>
              ) : geminiStatus === 'error' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 font-bold text-rose-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  المفتاح موجود لكن فيه خطأ: {geminiDiag}
                </span>
              ) : geminiStatus === 'missing' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  مفتاح GEMINI_API_KEY غير مضاف بعد في Vercel — يعمل بالوضع التفاعلي المحلي
                </span>
              ) : (
                <span className="text-navy-500">جاري فحص حالة مفتاح Gemini API لايف...</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" loading={healthLoading} onClick={handleRunHealthAudit}>
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                فحص صحة المنصة الآن
              </Button>
              {dueFollowups.length > 0 && (
                <Button size="sm" variant="gold" loading={dispatching} onClick={() => dispatchFollowups()}>
                  <Send className="h-3.5 w-3.5" />
                  إرسال المتابعات المستحقة الآن ({dueFollowups.length})
                </Button>
              )}
            </div>
          </div>

          {healthReport && (
            <div className="space-y-2.5 rounded-2xl border border-navy-200 bg-white p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold text-navy-950">
                  تقرير فحص صحة المنصة ({healthReport.criticalCount} حرج • {healthReport.warningCount} تنبيه • {healthReport.infoCount} تحسين)
                </p>
                <span className="text-[11px] text-navy-500">آخر فحص: {formatDateTimeAr(healthReport.checkedAt)}</span>
              </div>
              {healthReport.findings.length === 0 ? (
                <p className="rounded-xl bg-emerald-50 p-3 font-bold text-emerald-800">
                  ✅ المنصة سليمة 100% — تم فحص الامتحانات، الأسعار، الأكواد، المدفوعات، والدورات ولا توجد أي مشاكل تشغيلية الآن!
                </p>
              ) : (
                <div className="space-y-2">
                  {healthReport.findings.map((f, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                        f.severity === 'critical'
                          ? 'border-rose-300 bg-rose-50/70 text-rose-950'
                          : f.severity === 'warning'
                            ? 'border-amber-300 bg-amber-50/70 text-amber-950'
                            : 'border-navy-100 bg-navy-50/40 text-navy-900'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <p className="font-bold">
                          {f.severity === 'critical' ? '🔴 حرج:' : f.severity === 'warning' ? '🟡 تنبيه:' : 'ℹ️ تحسين:'} {f.title}
                        </p>
                        <p className="text-[11px] opacity-85">{f.detail}</p>
                      </div>
                      <Link
                        to={f.to}
                        className="shrink-0 rounded-lg bg-gold-400 px-3 py-1.5 text-[11px] font-bold text-navy-950 hover:bg-gold-300"
                      >
                        {f.linkLabel}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {feedbackMsg && (
            <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">{feedbackMsg}</p>
          )}

          {/* 1. AI Executive Digest */}
          <div className="space-y-3 rounded-2xl border border-gold-300 bg-gold-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-gold-600" />
                <h3 className="text-sm font-extrabold text-navy-950">ملخص ذكي لأسئلة واهتمامات الزوار</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={digestRange}
                  onChange={(e) => setDigestRange(e.target.value as '24h' | '7d' | '30d')}
                  className="h-9 rounded-xl border border-navy-200 bg-white px-3 text-xs font-bold text-navy-900"
                >
                  <option value="24h">آخر 24 ساعة</option>
                  <option value="7d">آخر 7 أيام</option>
                  <option value="30d">آخر 30 يوماً</option>
                </select>
                <Button size="sm" variant="gold" loading={digestLoading} onClick={generateDigest}>
                  <Sparkles className="h-3.5 w-3.5" />
                  توليد ملخص بالـ AI
                </Button>
              </div>
            </div>
            {digestText && (
              <div className="whitespace-pre-line rounded-xl border border-navy-100 bg-white p-3.5 text-xs leading-relaxed text-navy-900">
                {digestText}
              </div>
            )}
          </div>

          {/* 2. Silent Leads & Follow-up Scheduler */}
          <div className="space-y-3 rounded-2xl border border-navy-100 bg-white p-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-navy-700" />
              <h3 className="text-sm font-extrabold text-navy-950">
                عملاء سألوا وسكتوا — جدولة الرجوع إليهم ({silentLeads.length})
              </h3>
            </div>
            {silentLeads.length === 0 ? (
              <p className="text-xs text-navy-500">لا يوجد طلاب صامتون بانتظار المتابعة حالياً.</p>
            ) : (
              <div className="space-y-2.5">
                {silentLeads.map((lead) => {
                  const daysAgo = Math.max(0, Math.floor((Date.now() - new Date(lead.lastAt).getTime()) / (24 * 3600 * 1000)))
                  const wa = lead.phone ? whatsappLink(lead.phone) : null
                  return (
                    <div key={lead.userId} className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-navy-950">
                          خلي بالك: <span className="text-amber-900">{lead.name}</span> سأل عن{' '}
                          <span className="underline">{lead.item}</span>{' '}
                          {daysAgo === 0 ? 'اليوم' : `منذ ${daysAgo} يوم`} ولم يشترك بعد.
                        </p>
                        <div className="flex items-center gap-2">
                          {wa && (
                            <a href={wa} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-emerald-700 underline">
                              واتساب
                            </a>
                          )}
                          {onOpenStudentChat && (
                            <button
                              type="button"
                              onClick={() => onOpenStudentChat(lead.userId)}
                              className="text-[11px] font-bold text-navy-700 underline"
                            >
                              فتح المحادثة
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button size="sm" variant="gold" onClick={() => scheduleLeadFollowup({ userId: lead.userId, topic: lead.item, days: 0 })}>
                          ارجع له الآن
                        </Button>
                        {[
                          { label: 'بعد يوم', days: 1 },
                          { label: 'بعد 3 أيام', days: 3 },
                          { label: 'بعد أسبوع', days: 7 },
                          { label: 'بعد شهر', days: 30 },
                        ].map((opt) => (
                          <Button
                            key={opt.days}
                            size="sm"
                            variant="outline"
                            onClick={() => scheduleLeadFollowup({ userId: lead.userId, topic: lead.item, days: opt.days })}
                          >
                            {opt.label}
                          </Button>
                        ))}
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            placeholder="أيام"
                            value={customDaysMap[lead.userId] ?? ''}
                            onChange={(e) => setCustomDaysMap((m) => ({ ...m, [lead.userId]: e.target.value }))}
                            className="h-8 w-16 rounded-lg border border-navy-200 px-2 text-xs"
                            dir="ltr"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const d = Math.max(1, Number(customDaysMap[lead.userId]) || 1)
                              scheduleLeadFollowup({ userId: lead.userId, topic: lead.item, days: d })
                            }}
                          >
                            جدولة
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 3. Feedback Campaigns */}
          <div className="space-y-3 rounded-2xl border border-navy-100 bg-white p-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="h-4 w-4 text-rose-600" />
              <h3 className="text-sm font-extrabold text-navy-950">حملة جمع الفيدباك من الطلاب</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                label="المستهدف"
                value={fbTarget}
                onChange={(e) => setFbTarget(e.target.value as 'all' | 'course' | 'single')}
                options={[
                  { value: 'all', label: 'كل الطلاب المسجلين (أحدث 50)' },
                  { value: 'course', label: 'طلاب دورة محددة' },
                  { value: 'single', label: 'طالب محدد' },
                ]}
              />
              {fbTarget === 'course' && (
                <Select
                  label="اختر الدورة"
                  value={fbCourseId}
                  onChange={(e) => setFbCourseId(e.target.value)}
                  options={[
                    { value: '', label: 'اختر...' },
                    ...courses.map((c) => ({ value: c.id, label: c.title_ar })),
                  ]}
                />
              )}
              {fbTarget === 'single' && (
                <Select
                  label="اختر الطالب"
                  value={fbStudentId}
                  onChange={(e) => setFbStudentId(e.target.value)}
                  options={[
                    { value: '', label: 'اختر...' },
                    ...profiles.filter((p) => p.role === 'student').map((p) => ({
                      value: p.id,
                      label: `${p.full_name || 'طالب'} (${p.phone || ''})`,
                    })),
                  ]}
                />
              )}
              <Select
                label="وقت الإرسال"
                value={fbDelayDays}
                onChange={(e) => setFbDelayDays(e.target.value)}
                options={[
                  { value: '0', label: 'الآن فوراً' },
                  { value: '1', label: 'بعد يوم' },
                  { value: '3', label: 'بعد 3 أيام' },
                  { value: '7', label: 'بعد أسبوع' },
                ]}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="موضوع الفيدباك (اختياري)"
                placeholder="مثال: ورشة التصميم والذكاء الاصطناعي"
                value={fbTopic}
                onChange={(e) => setFbTopic(e.target.value)}
              />
              <Textarea
                label="توجيه إضافي للمساعد (اختياري)"
                rows={1}
                placeholder="مثال: اسألهم عن جودة الشرح والمواعيد"
                value={fbInstruction}
                onChange={(e) => setFbInstruction(e.target.value)}
              />
            </div>
            <Button size="sm" variant="gold" loading={dispatching} onClick={launchFeedbackCampaign}>
              <Send className="h-3.5 w-3.5" />
              {Number(fbDelayDays) === 0 ? 'روح خد فيدباك من الناس الآن' : 'جدولة طلب الفيدباك'}
            </Button>

            {repliedFeedbacks.length > 0 && (
              <div className="space-y-2 border-t border-navy-100 pt-3">
                <p className="text-xs font-extrabold text-emerald-800">
                  آراء وفيدباك الطلاب المستلمة ({repliedFeedbacks.length}):
                </p>
                {repliedFeedbacks.slice(0, 10).map((f) => {
                  const student = profiles.find((p) => p.id === f.user_id)
                  return (
                    <div key={f.id} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5 text-xs">
                      <p className="font-bold text-navy-950">
                        {student?.full_name || 'طالب'} {f.topic ? `• ${f.topic}` : ''}
                      </p>
                      <p className="mt-0.5 text-navy-800">{f.student_feedback}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 4. Escalations & Recent Logs */}
          <div className="space-y-3 rounded-2xl border border-navy-100 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-navy-950">
                الأسئلة المصعّدة وسجل محادثات المساعد
              </h3>
              <div className="flex gap-1.5">
                <Button size="sm" variant={logFilter === 'escalated' ? 'primary' : 'outline'} onClick={() => setLogFilter('escalated')}>
                  المصعّدة فقط ({unresolvedEscalations.length})
                </Button>
                <Button size="sm" variant={logFilter === 'all' ? 'primary' : 'outline'} onClick={() => setLogFilter('all')}>
                  الكل ({logs.length})
                </Button>
              </div>
            </div>
            {displayedLogs.length === 0 ? (
              <p className="text-xs text-navy-500">لا توجد سجلات في هذا الفلتر.</p>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {displayedLogs.map((l) => (
                  <div
                    key={l.id}
                    className={`space-y-1 rounded-xl border p-3 text-xs ${
                      l.escalated && !l.escalation_resolved
                        ? 'border-rose-300 bg-rose-50/50'
                        : 'border-navy-100 bg-navy-50/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-navy-950">
                        {l.visitor_name || 'زائر'} {l.interested_item ? `• مهتم بـ: ${l.interested_item}` : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-navy-500">{formatDateTimeAr(l.created_at)}</span>
                        {l.escalated && !l.escalation_resolved && (
                          <Button size="sm" variant="success" onClick={() => resolveEscalation.mutate(l.id)}>
                            <UserCheck className="h-3 w-3" />
                            تمت المراجعة
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-navy-900"><strong>السؤال:</strong> {l.user_message}</p>
                    <p className="text-navy-600 line-clamp-2"><strong>الرد:</strong> {l.assistant_reply}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Scheduled Follow-ups Queue */}
          {followups.filter((f) => f.status === 'scheduled').length > 0 && (
            <div className="space-y-2 rounded-2xl border border-navy-100 bg-navy-50/40 p-3 text-xs">
              <p className="font-bold text-navy-900">المتابعات المجدولة القادمة:</p>
              {followups
                .filter((f) => f.status === 'scheduled')
                .slice(0, 10)
                .map((f) => {
                  const p = profiles.find((u) => u.id === f.user_id)
                  return (
                    <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2">
                      <span>
                        <strong>{p?.full_name || 'طالب'}</strong> ({f.kind === 'feedback' ? 'فيدباك' : 'متابعة'}) — {f.topic} •{' '}
                        <span className="text-navy-500">موعدها: {formatDateTimeAr(f.scheduled_for)}</span>
                      </span>
                      <Button size="sm" variant="danger" onClick={() => cancelFollowup.mutate(f.id)}>
                        <Trash2 className="h-3 w-3" />
                        إلغاء
                      </Button>
                    </div>
                  )
                })}
            </div>
          )}
        </div>
      </CollapsibleSection>
    </div>
  )
}
