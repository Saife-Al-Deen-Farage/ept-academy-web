import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mic,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import {
  PRESENTATION_ACCESS_MODE_LABELS,
  useDecidePresentationRequest,
  useDeletePresentationRequest,
  usePreApprovePresentationEmail,
  usePresentationRequestsAdmin,
  usePresentationSecretAdmin,
  usePresentations,
  useSavePresentation,
} from '@/features/presentations/usePresentations'
import { formatDateTimeAr, getErrorMessage } from '@/lib/utils'
import type { PresentationAccessMode, PresentationItem } from '@/types/db'

const ACCESS_MODES: PresentationAccessMode[] = [
  'admin_only',
  'public',
  'enrolled_only',
  'password_open',
  'password_approval',
]

function generateRandomPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = 'EPT-'
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

export function AdminPresentationsPage() {
  const { user } = useAuth()
  const { data: presentations = [], isLoading } = usePresentations(true)
  const { data: courses = [] } = useCourses(true)
  const savePresentation = useSavePresentation()
  const decideRequest = useDecidePresentationRequest()
  const preApprove = usePreApprovePresentationEmail()
  const deleteRequest = useDeletePresentationRequest()

  const [selectedId, setSelectedId] = useState<string>('')
  const selected = useMemo(
    () => presentations.find((p) => p.id === selectedId) ?? presentations[0] ?? null,
    [presentations, selectedId],
  )

  useEffect(() => {
    if (!selectedId && presentations.length > 0) {
      const intensive = presentations.find((p) => p.slug === 'intensive-diploma')
      setSelectedId((intensive ?? presentations[0]).id)
    }
  }, [presentations, selectedId])

  const { data: savedSecret = '' } = usePresentationSecretAdmin(selected?.id, Boolean(selected))
  const { data: requests = [], isLoading: reqLoading } = usePresentationRequestsAdmin(selected?.id, Boolean(selected))

  // Editable settings state
  const [titleAr, setTitleAr] = useState('')
  const [subtitleAr, setSubtitleAr] = useState('')
  const [courseId, setCourseId] = useState('')
  const [accessMode, setAccessMode] = useState<PresentationAccessMode>('password_approval')
  const [allowDownload, setAllowDownload] = useState(false)
  const [isPublished, setIsPublished] = useState(true)
  const [passwordInput, setPasswordInput] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveErr, setSaveErr] = useState('')
  const [copiedMsg, setCopiedMsg] = useState('')

  // Requests filter & pre-approve
  const [reqFilter, setReqFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [preEmail, setPreEmail] = useState('')
  const [preName, setPreName] = useState('')
  const [preMsg, setPreMsg] = useState('')

  // New presentation form
  const [showNewForm, setShowNewForm] = useState(false)
  const [newSlug, setNewSlug] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newHubPath, setNewHubPath] = useState('/presentations/')
  const [newCourseId, setNewCourseId] = useState('')
  const [newPass, setNewPass] = useState('')

  useEffect(() => {
    if (!selected) return
    setTitleAr(selected.title_ar)
    setSubtitleAr(selected.subtitle_ar)
    setCourseId(selected.course_id ?? '')
    setAccessMode(selected.access_mode)
    setAllowDownload(Boolean(selected.allow_download))
    setIsPublished(Boolean(selected.is_published))
    setSaveMsg('')
    setSaveErr('')
  }, [selected?.id, selected?.updated_at])

  useEffect(() => {
    setPasswordInput(savedSecret || '')
  }, [savedSecret, selected?.id])

  const filteredRequests = useMemo(() => {
    if (reqFilter === 'all') return requests
    return requests.filter((r) => r.status === reqFilter)
  }, [requests, reqFilter])

  const pendingCount = requests.filter((r) => r.status === 'pending').length
  const approvedCount = requests.filter((r) => r.status === 'approved').length

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    setSaveMsg('')
    setSaveErr('')
    try {
      await savePresentation.mutateAsync({
        id: selected.id,
        slug: selected.slug,
        course_id: courseId || null,
        title_ar: titleAr,
        subtitle_ar: subtitleAr,
        session_label: selected.session_label,
        hub_path: selected.hub_path,
        items: selected.items,
        access_mode: accessMode,
        allow_download: allowDownload,
        is_published: isPublished,
        access_password: passwordInput,
      })
      setSaveMsg('تم حفظ الصلاحيات وكلمة السر وإعدادات العرض بنجاح! ✅')
    } catch (err) {
      setSaveErr(getErrorMessage(err, 'تعذر حفظ الإعدادات'))
    }
  }

  async function handleCreateNew(e: FormEvent) {
    e.preventDefault()
    setSaveErr('')
    try {
      const cleanSlug = newSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-')
      const items: PresentationItem[] = [
        {
          key: 'main',
          title_ar: newTitle.trim(),
          path: newHubPath.trim(),
          kind: 'slides',
        },
      ]
      const newId = await savePresentation.mutateAsync({
        slug: cleanSlug,
        course_id: newCourseId || null,
        title_ar: newTitle.trim(),
        subtitle_ar: '',
        session_label: 'عرض تفاعلي',
        hub_path: newHubPath.trim(),
        items,
        access_mode: 'password_approval',
        allow_download: false,
        is_published: true,
        access_password: newPass || generateRandomPassword(),
        created_by: user?.id ?? null,
      })
      setSelectedId(newId)
      setShowNewForm(false)
      setNewSlug('')
      setNewTitle('')
      setNewHubPath('/presentations/')
      setNewPass('')
      setSaveMsg('تم إضافة العرض التقديمي الجديد بنجاح!')
    } catch (err) {
      setSaveErr(getErrorMessage(err, 'تعذر إنشاء العرض الجديد'))
    }
  }

  async function handlePreApprove(e: FormEvent) {
    e.preventDefault()
    if (!selected || !preEmail.trim()) return
    setPreMsg('')
    try {
      await preApprove.mutateAsync({
        presentationId: selected.id,
        email: preEmail,
        fullName: preName,
        decidedBy: user?.id ?? null,
      })
      setPreEmail('')
      setPreName('')
      setPreMsg('تم إضافة الإيميل وقبوله مسبقاً بنجاح ✅')
    } catch (err) {
      setSaveErr(getErrorMessage(err, 'تعذر إضافة الإيميل'))
    }
  }

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedMsg(`تم نسخ ${label}!`)
    window.setTimeout(() => setCopiedMsg(''), 2000)
  }

  const shareUrl = selected ? `${window.location.origin}/presentations/${selected.slug}` : ''

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950">إدارة العروض التقديمية والصلاحيات</h1>
          <p className="mt-1 text-sm text-navy-600">
            تحكّم كامل في من يفتح العرض التقديمي، كلمة السر، قبول الإيميلات، وإتاحة التنزيل والطباعة.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="gold" size="sm" onClick={() => setShowNewForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showNewForm ? 'إلغاء' : 'إضافة عرض جديد'}
          </Button>
          <ButtonLink to="/admin" variant="outline" size="sm">
            لوحة الأدمن
          </ButtonLink>
        </div>
      </div>

      {copiedMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
          {copiedMsg}
        </div>
      )}

      {showNewForm && (
        <Card className="border-gold-300 bg-gold-50/40">
          <form onSubmit={handleCreateNew} className="space-y-4">
            <h2 className="text-base font-extrabold text-navy-950">إضافة عرض تقديمي جديد بالكود</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="عنوان العرض (بالعربي)"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثال: ورشة البرمجة للأطفال"
              />
              <Input
                label="الرابط المختصر (Slug بالإنجليزي)"
                dir="ltr"
                required
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="kids-coding-deck"
              />
              <Input
                label="مسار الملف داخل public/"
                dir="ltr"
                required
                value={newHubPath}
                onChange={(e) => setNewHubPath(e.target.value)}
                placeholder="/presentations/kids-coding/index.html"
              />
              <Select
                label="الحدث / الدورة المرتبطة (اختياري)"
                value={newCourseId}
                onChange={(e) => setNewCourseId(e.target.value)}
                options={[
                  { value: '', label: '— بدون ربط بدورة —' },
                  ...courses.map((c) => ({ value: c.id, label: c.title_ar })),
                ]}
              />
              <Input
                label="كلمة السر المبدئية"
                dir="ltr"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="اتركها فارغة لتوليدها تلقائياً"
              />
            </div>
            <Button type="submit" variant="primary" size="sm" loading={savePresentation.isPending}>
              حفظ وإضافة العرض
            </Button>
          </form>
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل العروض التقديمية...</p>
      ) : presentations.length === 0 ? (
        <EmptyState title="لا توجد عروض تقديمية بعد" description="اضغط «إضافة عرض جديد» لإضافة أول عرض تفاعلي." />
      ) : (
        <>
          {/* Presentation Selector */}
          <div className="flex flex-wrap gap-2">
            {presentations.map((pres) => (
              <button
                key={pres.id}
                type="button"
                onClick={() => setSelectedId(pres.id)}
                className={`rounded-2xl border px-4 py-2.5 text-right text-sm font-bold transition ${
                  selected?.id === pres.id
                    ? 'border-gold-400 bg-navy-900 text-white shadow-sm'
                    : 'border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                }`}
              >
                <span className="block">{pres.title_ar}</span>
                <span className={`block text-[11px] font-semibold ${selected?.id === pres.id ? 'text-gold-300' : 'text-navy-500'}`}>
                  {PRESENTATION_ACCESS_MODE_LABELS[pres.access_mode].short} • /{pres.slug}
                </span>
              </button>
            ))}
          </div>

          {selected && (
            <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
              {/* Settings Panel */}
              <Card className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-100 pb-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-navy-950">إعدادات الصلاحيات والأمان</h2>
                    <p className="text-xs text-navy-500" dir="ltr">{shareUrl}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => copyText(shareUrl, 'رابط العرض')}>
                      <Copy className="h-3.5 w-3.5" />
                      نسخ الرابط
                    </Button>
                    <ButtonLink to={`/presentations/${selected.slug}`} variant="primary" size="sm">
                      <ExternalLink className="h-3.5 w-3.5" />
                      فتح العرض
                    </ButtonLink>
                  </div>
                </div>

                {/* Quick Presenter Links */}
                <div className="flex flex-wrap gap-2 rounded-2xl bg-navy-50 p-3">
                  <span className="w-full text-[11px] font-extrabold text-navy-700">
                    🎙️ فتح نافذة المحاضر (يظهر فيها تنبيه وقت الشرح العملي السري):
                  </span>
                  {selected.items
                    .filter((it) => it.kind === 'slides')
                    .map((it) => (
                      <a
                        key={it.key}
                        href={`${it.path}?presenter=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-gold-300 hover:bg-navy-800"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        {it.title_ar}
                      </a>
                    ))}
                </div>

                <form onSubmit={handleSaveSettings} className="space-y-5">
                  {/* 5 Access Mode Cards */}
                  <div className="space-y-2">
                    <p className="text-sm font-extrabold text-navy-900">1. من يستطيع فتح العرض التقديمي؟</p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {ACCESS_MODES.map((mode) => {
                        const meta = PRESENTATION_ACCESS_MODE_LABELS[mode]
                        const active = accessMode === mode
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setAccessMode(mode)}
                            className={`flex flex-col gap-1 rounded-2xl border-2 p-3 text-right transition ${
                              active
                                ? 'border-gold-400 bg-navy-950 text-white shadow-sm'
                                : 'border-navy-100 bg-white text-navy-900 hover:border-navy-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold">{meta.label}</span>
                              {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-400" />}
                            </div>
                            <span className={`text-[11px] leading-relaxed ${active ? 'text-navy-200' : 'text-navy-500'}`}>
                              {meta.desc}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Password Config */}
                  {(accessMode === 'password_open' || accessMode === 'password_approval') && (
                    <div className="space-y-2 rounded-2xl border border-gold-300 bg-gold-50/70 p-4">
                      <p className="flex items-center gap-1.5 text-sm font-extrabold text-navy-950">
                        <KeyRound className="h-4 w-4 text-gold-600" />
                        2. كلمة سر العرض (مشفرة ومحمية في السيرفر — لا تظهر لأحد غيرك)
                      </p>
                      <div className="flex flex-wrap items-end gap-2">
                        <div className="relative min-w-[200px] flex-1">
                          <Input
                            label="كلمة السر الحالية"
                            dir="ltr"
                            type={showPass ? 'text' : 'password'}
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="مثال: EPT2026"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass((v) => !v)}
                            className="absolute left-3 top-[34px] text-navy-500 hover:text-navy-900"
                          >
                            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const p = generateRandomPassword()
                            setPasswordInput(p)
                            setShowPass(true)
                          }}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          توليد عشوائية
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => copyText(passwordInput, 'كلمة السر')}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          نسخ
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Download & Publish Toggles */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-navy-200 bg-white p-3.5">
                      <Checkbox
                        checked={allowDownload}
                        onChange={(e) => setAllowDownload(e.target.checked)}
                        label={
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy-900">
                            <Download className="h-3.5 w-3.5 text-emerald-600" />
                            السماح للناس بتنزيل وطباعة العرض (PDF)
                          </span>
                        }
                      />
                      <p className="mt-1 pr-6 text-[11px] text-navy-500">
                        ملاحظة: أنت كأدمن تستطيع التنزيل والطباعة دائماً حتى لو كان الخيار مغلقاً للطلاب.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-navy-200 bg-white p-3.5">
                      <Checkbox
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                        label={
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy-900">
                            <ShieldCheck className="h-3.5 w-3.5 text-navy-700" />
                            العرض منشور ومرئي داخل المنصة
                          </span>
                        }
                      />
                      <p className="mt-1 pr-6 text-[11px] text-navy-500">
                        عند الإلغاء يختفي العرض تماماً عن الطلاب ويبقى متاحاً لك فقط.
                      </p>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="عنوان العرض" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} required />
                    <Select
                      label="الحدث / الدورة المرتبطة"
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      options={[
                        { value: '', label: '— غير مرتبط بدورة —' },
                        ...courses.map((c) => ({ value: c.id, label: c.title_ar })),
                      ]}
                    />
                  </div>
                  <Textarea
                    label="وصف مختصر"
                    rows={2}
                    value={subtitleAr}
                    onChange={(e) => setSubtitleAr(e.target.value)}
                  />

                  {saveErr && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{saveErr}</p>}
                  {saveMsg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">{saveMsg}</p>}

                  <Button type="submit" variant="gold" size="lg" className="w-full" loading={savePresentation.isPending}>
                    <Save className="h-4 w-4" />
                    حفظ الصلاحيات والإعدادات
                  </Button>
                </form>
              </Card>

              {/* Access Requests & Approvals Panel */}
              <div className="space-y-4">
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold text-navy-950">إيميلات الدخول والطلبات</h2>
                    <div className="flex items-center gap-1.5">
                      <Pill tone="pending">{pendingCount} بالانتظار</Pill>
                      <Pill tone="approved">{approvedCount} مقبول</Pill>
                    </div>
                  </div>

                  {/* Pre-Approve Email Form */}
                  <form onSubmit={handlePreApprove} className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                      <UserCheck className="h-4 w-4 text-emerald-700" />
                      قبول إيميل مسبقاً (يفتح له العرض فوراً عند الدخول)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        dir="ltr"
                        type="email"
                        required
                        placeholder="student@email.com"
                        value={preEmail}
                        onChange={(e) => setPreEmail(e.target.value)}
                      />
                      <Input
                        placeholder="الاسم (اختياري)"
                        value={preName}
                        onChange={(e) => setPreName(e.target.value)}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Button type="submit" variant="primary" size="sm" loading={preApprove.isPending}>
                        إضافة وقبول
                      </Button>
                      {preMsg && <span className="text-xs font-bold text-emerald-800">{preMsg}</span>}
                    </div>
                  </form>

                  {/* Filter pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['all', `الكل (${requests.length})`],
                        ['pending', `قيد الانتظار (${pendingCount})`],
                        ['approved', `مقبول (${approvedCount})`],
                        ['rejected', 'مرفوض'],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setReqFilter(k)}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          reqFilter === k
                            ? 'bg-navy-900 text-white'
                            : 'bg-navy-50 text-navy-700 hover:bg-navy-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {reqLoading ? (
                    <p className="text-xs text-navy-500">جاري تحميل الطلبات...</p>
                  ) : filteredRequests.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-navy-200 p-6 text-center text-xs text-navy-500">
                      <Lock className="mx-auto mb-2 h-6 w-6 text-navy-300" />
                      لا توجد طلبات دخول في هذا التصنيف حالياً.
                    </div>
                  ) : (
                    <Table
                      data={filteredRequests}
                      getRowKey={(req) => req.id}
                      columns={[
                        {
                          key: 'email',
                          header: 'الإيميل والاسم',
                          render: (req) => (
                            <div>
                              <div className="font-bold text-navy-950" dir="ltr">
                                {req.email}
                              </div>
                              <div className="text-[11px] text-navy-500">
                                {req.full_name || '—'} • {formatDateTimeAr(req.created_at)}
                              </div>
                            </div>
                          ),
                        },
                        {
                          key: 'status',
                          header: 'الحالة',
                          render: (req) => (
                            <Pill
                              tone={
                                req.status === 'approved'
                                  ? 'approved'
                                  : req.status === 'rejected'
                                    ? 'rejected'
                                    : 'pending'
                              }
                            >
                              {req.status === 'approved'
                                ? 'مقبول'
                                : req.status === 'rejected'
                                  ? 'مرفوض'
                                  : 'بالانتظار'}
                            </Pill>
                          ),
                        },
                        {
                          key: 'actions',
                          header: 'إجراء',
                          render: (req) => (
                            <div className="flex flex-wrap items-center gap-1">
                              {req.status !== 'approved' && (
                                <button
                                  type="button"
                                  title="قبول الإيميل"
                                  onClick={() =>
                                    decideRequest.mutate({
                                      id: req.id,
                                      status: 'approved',
                                      decidedBy: user?.id ?? null,
                                    })
                                  }
                                  className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {req.status !== 'rejected' && (
                                <button
                                  type="button"
                                  title="رفض"
                                  onClick={() =>
                                    decideRequest.mutate({
                                      id: req.id,
                                      status: 'rejected',
                                      decidedBy: user?.id ?? null,
                                    })
                                  }
                                  className="rounded-lg bg-rose-600 p-1.5 text-white hover:bg-rose-700"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="حذف السجل"
                                onClick={() => deleteRequest.mutate(req.id)}
                                className="rounded-lg bg-navy-100 p-1.5 text-navy-700 hover:bg-navy-200"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ),
                        },
                      ]}
                    />
                  )}
                </Card>

                <Card className="bg-navy-50/70 text-xs leading-relaxed text-navy-700">
                  <p className="mb-1 font-extrabold text-navy-900">💡 كيف تعمل الحماية بذكاء؟</p>
                  <ul className="list-disc space-y-1 pr-4">
                    <li>لو اخترت <strong>«كلمة سر + موافقتي على كل إيميل»</strong>: حتى لو تسربت كلمة السر لأي شخص، لن يفتح له العرض إلا بعد ضغطك على ✅ أمام إيميله.</li>
                    <li>لو اخترت <strong>«كلمة سر عامة»</strong>: أي شخص معه كلمة السر يدخل فوراً ويسجّل إيميله في القائمة للاطلاع فقط.</li>
                    <li>تقدر في أي لحظة تفعّل أو تقفل <strong>تنزيل وطباعة الـ PDF</strong> بضغطة واحدة.</li>
                    <li>لو حابب تربطه بحسابه المسجّل في الحدث بدون باسورد، اختر <strong>«لمشتركي الحدث فقط»</strong>.</li>
                  </ul>
                  <Link to={`/presentations/${selected.slug}`} className="mt-2 inline-block font-bold text-navy-900 underline">
                    معاينة صفحة القفل/العرض كما يراها المتدرب ←
                  </Link>
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
