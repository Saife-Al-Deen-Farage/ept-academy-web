import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Award, BookOpen, Building2, Check, Eye, Landmark, MessageSquare, Palette, Search, Send, Settings, ShieldCheck, Users, X } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, Input, Select } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { PERMISSION_PRESETS, PERMISSION_SECTIONS, type UserPermissionsMap } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/useAuth'
import { useAdminUserActivity, useAllProfiles, useChangeRole, useRemoveAvatar, useUpdateUserPermissions } from '@/features/profile/useProfile'
import { useSendAdminSupportReply } from '@/features/support/useSupportMessages'
import {
  defaultThemeSettings,
  emptyBankSettings,
  emptySiteSettings,
  useBankSettings,
  useMemberCounterSettings,
  usePublicMemberCounts,
  useSaveSetting,
  useSiteSettings,
  useThemeSettings,
  type MemberCounterSettings,
  type SiteThemeId,
  type ThemeSettings,
} from '@/features/settings/useSettings'
import { gradeLabel, occupationLabels, roleLabels } from '@/lib/labels'
import { avatarUrl } from '@/lib/storage'
import { formatDateTimeAr, formatEgp, whatsappLink } from '@/lib/utils'
import type { BankTransferSettings, Profile, SiteSettings, SocialLink, UserRole } from '@/types/db'

export function AdminSettingsPage() {
  const { user: currentAdmin } = useAuth()
  const { data: siteData } = useSiteSettings()
  const { data: bankData } = useBankSettings()
  const { data: themeData } = useThemeSettings()
  const { data: counterData } = useMemberCounterSettings()
  const { data: liveCounts } = usePublicMemberCounts()
  const { data: profiles = [] } = useAllProfiles()
  const saveSetting = useSaveSetting()
  const changeRole = useChangeRole()
  const removeAvatar = useRemoveAvatar()
  const updatePerms = useUpdateUserPermissions()
  const sendDirectMsg = useSendAdminSupportReply()
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null)
  const { data: userActivity, isLoading: loadingActivity } = useAdminUserActivity(selectedUser?.id)
  const [directMsgText, setDirectMsgText] = useState('')
  const [directMsgSent, setDirectMsgSent] = useState(false)
  const [permDraft, setPermDraft] = useState<UserPermissionsMap>({})
  const [permSaved, setPermSaved] = useState(false)
  const [counterDraft, setCounterDraft] = useState<MemberCounterSettings>({
    enabled: true,
    mode: 'real',
    scope: 'total',
    base_offset: 0,
    label_ar: 'طالب ومستخدم مسجل بالأكاديمية',
  })
  const [baseOffsetText, setBaseOffsetText] = useState('0')
  const [counterSavedMsg, setCounterSavedMsg] = useState('')

  useEffect(() => {
    if (counterData) {
      setCounterDraft(counterData)
      setBaseOffsetText(String(counterData.base_offset ?? 0))
    }
  }, [counterData])

  function openUserModal(u: Profile) {
    setSelectedUser(u)
    setDirectMsgText('')
    setDirectMsgSent(false)
    setPermDraft((u.permissions && typeof u.permissions === 'object' ? u.permissions : {}) as UserPermissionsMap)
    setPermSaved(false)
  }

  const [site, setSite] = useState<SiteSettings>(emptySiteSettings)
  const [bank, setBank] = useState<BankTransferSettings>(emptyBankSettings)
  const [theme, setTheme] = useState<ThemeSettings>(defaultThemeSettings)
  const [savedMsg, setSavedMsg] = useState('')
  const [userSearch, setUserSearch] = useState('')

  useEffect(() => {
    if (themeData) setTheme(themeData)
  }, [themeData])

  const filteredProfiles = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    if (!q) return profiles
    const startsWithMatches: Profile[] = []
    const containsMatches: Profile[] = []
    for (const p of profiles) {
      const name = (p.full_name || '').toLowerCase()
      const phone = (p.phone || '').toLowerCase()
      const firstWordMatch = name.split(/\s+/).some((w) => w.startsWith(q))
      if (name.startsWith(q) || firstWordMatch) {
        startsWithMatches.push(p)
      } else if (name.includes(q) || phone.includes(q)) {
        containsMatches.push(p)
      }
    }
    return [...startsWithMatches, ...containsMatches]
  }, [profiles, userSearch])

  useEffect(() => {
    if (siteData) setSite(siteData)
  }, [siteData])

  useEffect(() => {
    if (bankData) setBank(bankData)
  }, [bankData])

  async function handleSaveSite(e: FormEvent) {
    e.preventDefault()
    await saveSetting.mutateAsync({ key: 'site', value: site })
    setSavedMsg('تم حفظ إعدادات الموقع بنجاح')
  }

  async function handleSaveBank(e: FormEvent) {
    e.preventDefault()
    await saveSetting.mutateAsync({ key: 'bank_transfer', value: bank })
    setSavedMsg('تم حفظ بيانات التحويل بنجاح')
  }

  function updateSocial(index: number, patch: Partial<SocialLink>) {
    setSite((prev) => ({
      ...prev,
      social_links: prev.social_links.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }))
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-navy-900">إعدادات الموقع والمستخدمين</h1>
      {savedMsg && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{savedMsg}</p>}

      <CollapsibleSection
        title="ثيم ومظهر الموقع (4 تصميمات)"
        subtitle="اضغط لتغيير شكل وألوان الموقع للمناسبات والأعياد أو الوضع الليلي بضغطة واحدة"
        icon={<Palette className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { id: 'classic' as SiteThemeId, title: 'الملكي الكلاسيكي', desc: 'كريمي × كحلي ملكي × ذهبي', colors: ['#FFFFFF', '#0B2C71', '#F6BC33'] },
                { id: 'dark_tech' as SiteThemeId, title: 'الليلي التكنولوجي', desc: 'دارك مود ليلي × توهج ذهبي', colors: ['#060F26', '#0D1B3D', '#F6BC33'] },
                { id: 'festive' as SiteThemeId, title: 'الأعياد والمناسبات', desc: 'خلفية احتفالية دافئة وزخارف ذهبية', colors: ['#FFFBF0', '#0B2C71', '#F6BC33'] },
                { id: 'executive' as SiteThemeId, title: 'العصري التنفيذي', desc: 'زمردي كحلي × أبيض ناصع × ذهبي', colors: ['#F4F7FB', '#0F3D3E', '#EAB308'] },
                { id: 'obsidian_gold' as SiteThemeId, title: 'الأسود والذهبي الملكي (VIP)', desc: 'أسود فاخر × خطوط بيضاء × ذهبي لامع', colors: ['#070709', '#141418', '#F6BC33'] },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTheme((prev) => ({ ...prev, id: opt.id }))
                  document.documentElement.setAttribute('data-theme', opt.id)
                }}
                className={`space-y-2 rounded-2xl border-2 p-3 text-right transition-all ${
                  theme.id === opt.id
                    ? 'border-gold-400 bg-gold-50/40 ring-2 ring-gold-300'
                    : 'border-navy-100 bg-white hover:border-navy-300'
                }`}
              >
                <div className="flex gap-1.5">
                  {opt.colors.map((c) => (
                    <span key={c} className="h-5 w-5 rounded-full border border-navy-200" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <p className="text-sm font-bold text-navy-950">{opt.title}</p>
                <p className="text-[11px] text-navy-500">{opt.desc}</p>
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="gold"
            loading={saveSetting.isPending}
            onClick={async () => {
              await saveSetting.mutateAsync({ key: 'theme', value: theme })
              setSavedMsg('تم اعتماد الثيم الجديد لكل زوار الموقع بنجاح ✓')
            }}
          >
            اعتماد الثيم للموقع بالكامل
          </Button>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="إعدادات الموقع"
        subtitle="اضغط هنا لفتح بيانات الأكاديمية وبيانات التحويل البنكي"
        icon={<Settings className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <CollapsibleSection
            title="بيانات الأكاديمية والتواصل"
            subtitle="اضغط لعرض وتعديل الاسم، الهاتف، الواتساب، العنوان، والسوشيال ميديا"
            icon={<Building2 className="h-4 w-4" />}
            defaultOpen={false}
          >
            <form onSubmit={handleSaveSite} className="space-y-4">
              <Input label="اسم الأكاديمية" value={site.academy_name} onChange={(e) => setSite({ ...site, academy_name: e.target.value })} />
              <Input label="الشعار (Tagline)" value={site.tagline} onChange={(e) => setSite({ ...site, tagline: e.target.value })} />
              <Input label="رقم الهاتف" value={site.phone} onChange={(e) => setSite({ ...site, phone: e.target.value })} dir="ltr" />
              <Input label="رقم واتساب الدعم الفني" value={site.whatsapp_support} onChange={(e) => setSite({ ...site, whatsapp_support: e.target.value })} dir="ltr" />
              <Input label="البريد الإلكتروني" value={site.email} onChange={(e) => setSite({ ...site, email: e.target.value })} dir="ltr" />
              <Input label="العنوان" value={site.address} onChange={(e) => setSite({ ...site, address: e.target.value })} />
              <Input
                label="رابط مجموعة Google Group (للمختبرين على Google Play)"
                value={site.google_group_url || ''}
                onChange={(e) => setSite({ ...site, google_group_url: e.target.value })}
                placeholder="https://groups.google.com/g/ept-academy-testers"
                dir="ltr"
              />
              <Input
                label="رابط التطبيق على متجر Google Play"
                value={site.google_play_url || ''}
                onChange={(e) => setSite({ ...site, google_play_url: e.target.value })}
                placeholder="https://play.google.com/store/apps/details?id=..."
                dir="ltr"
              />
              <div className="space-y-3 rounded-2xl border border-gold-300/70 bg-gold-50/50 p-3">
                <p className="text-xs font-extrabold text-navy-900">إعدادات الحدث الأساسي الخاص (الشاشة الرئيسية + شهادة الحدث الخاص)</p>
                <Input
                  label="اسم الحدث الخاص"
                  value={site.special_event_title || ''}
                  onChange={(e) => setSite({ ...site, special_event_title: e.target.value })}
                  placeholder="عرض الإجازة المكثف — التصميم والذكاء الاصطناعي والبيزنس"
                />
                <Input
                  label="وصف الحدث الخاص (يوضح المزايا الحصرية للحدث فقط)"
                  value={site.special_event_subtitle || ''}
                  onChange={(e) => setSite({ ...site, special_event_subtitle: e.target.value })}
                />
                <Input
                  label="رابط الاشتراك في الحدث الخاص"
                  value={site.special_event_url || ''}
                  onChange={(e) => setSite({ ...site, special_event_url: e.target.value })}
                  placeholder="/courses/98e31344-753e-46bc-a902-b1b31d0aad31"
                  dir="ltr"
                />
              </div>
              <div className="space-y-3 rounded-2xl border border-navy-200 bg-navy-50/50 p-3">
                <p className="text-xs font-extrabold text-navy-900">فيديو الشرح التلقائي للمنصة (يوتيوب عائم)</p>
                <Input
                  label="رابط فيديو اليوتيوب"
                  value={site.promo_video_url || ''}
                  onChange={(e) => setSite({ ...site, promo_video_url: e.target.value })}
                  placeholder="https://youtu.be/z2YpIKxuM5w"
                  dir="ltr"
                />
                <Checkbox
                  label="تشغيل الفيديو تلقائياً بشكل متكرر للزوار (مع زر إغلاق وصوت)"
                  checked={site.promo_video_enabled !== false}
                  onChange={(e) => setSite({ ...site, promo_video_enabled: e.target.checked })}
                />
              </div>

              <div className="space-y-2 border-t border-navy-100 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-navy-900">روابط السوشيال ميديا</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setSite((prev) => ({
                        ...prev,
                        social_links: [...prev.social_links, { platform: 'instagram', url: '' }],
                      }))
                    }
                  >
                    + إضافة منصة
                  </Button>
                </div>
                {site.social_links.map((s, idx) => (
                  <div key={idx} className="grid grid-cols-[110px_1fr_auto] gap-2 items-center">
                    <input
                      value={s.platform}
                      onChange={(e) => updateSocial(idx, { platform: e.target.value })}
                      placeholder="facebook"
                      className="rounded-lg border border-navy-100 px-2.5 py-2 text-xs"
                      dir="ltr"
                    />
                    <input
                      value={s.url}
                      onChange={(e) => updateSocial(idx, { url: e.target.value })}
                      placeholder="https://..."
                      className="rounded-lg border border-navy-100 px-2.5 py-2 text-xs"
                      dir="ltr"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setSite((prev) => ({
                          ...prev,
                          social_links: prev.social_links.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      حذف
                    </Button>
                  </div>
                ))}
              </div>
              <Button type="submit" loading={saveSetting.isPending}>حفظ بيانات الأكاديمية</Button>
            </form>
          </CollapsibleSection>

          <CollapsibleSection
            title="بيانات التحويل البنكي والمحافظ"
            subtitle="اضغط لعرض وتعديل فودافون كاش، إنستاباي، والحساب البنكي"
            icon={<Landmark className="h-4 w-4" />}
            defaultOpen={false}
          >
            <form onSubmit={handleSaveBank} className="space-y-4">
              <Input label="رقم فودافون كاش" value={bank.vodafone_cash} onChange={(e) => setBank({ ...bank, vodafone_cash: e.target.value })} dir="ltr" />
              <Input label="حساب إنستاباي (InstaPay)" value={bank.instapay} onChange={(e) => setBank({ ...bank, instapay: e.target.value })} dir="ltr" />
              <Input label="اسم البنك" value={bank.bank_name} onChange={(e) => setBank({ ...bank, bank_name: e.target.value })} />
              <Input label="اسم صاحب الحساب" value={bank.account_name} onChange={(e) => setBank({ ...bank, account_name: e.target.value })} />
              <Input label="رقم الحساب" value={bank.account_number} onChange={(e) => setBank({ ...bank, account_number: e.target.value })} dir="ltr" />
              <Input label="IBAN" value={bank.iban} onChange={(e) => setBank({ ...bank, iban: e.target.value })} dir="ltr" />
              <Button type="submit" variant="gold" loading={saveSetting.isPending}>حفظ بيانات التحويل</Button>
            </form>
          </CollapsibleSection>
        </div>
      </CollapsibleSection>

      {/* Public Member Counter Control */}
      <CollapsibleSection
        title="عداد المسجلين على الموقع"
        subtitle="التحكم في إظهار أو إخفاء عدد الطلاب والمدربين أو البدء من رقم أساسي (مثل 500 + المسجلين الجدد)"
        badge={counterDraft.enabled ? 'ظاهر' : 'مخفي'}
        icon={<Users className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          {liveCounts && (
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-xl bg-navy-100 px-3 py-1.5 font-bold text-navy-900">
                الطلاب الفعليون: {liveCounts.students_count}
              </span>
              <span className="rounded-xl bg-navy-100 px-3 py-1.5 font-bold text-navy-900">
                المدربون الفعليون: {liveCounts.instructors_count}
              </span>
              <span className="rounded-xl bg-emerald-100 px-3 py-1.5 font-bold text-emerald-900">
                الإجمالي الفعلي: {liveCounts.total_count}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy-100 bg-navy-50/50 p-3">
            <label className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <input
                type="checkbox"
                checked={counterDraft.enabled}
                onChange={(e) => setCounterDraft({ ...counterDraft, enabled: e.target.checked })}
              />
              إظهار عداد المسجلين للزوار والطلاب في الصفحة الرئيسية
            </label>
            <Button
              type="button"
              size="sm"
              variant={counterDraft.enabled ? 'danger' : 'gold'}
              loading={saveSetting.isPending}
              onClick={async () => {
                const next = { ...counterDraft, enabled: !counterDraft.enabled }
                setCounterDraft(next)
                await saveSetting.mutateAsync({ key: 'member_counter', value: next })
                setCounterSavedMsg(next.enabled ? 'تم إظهار العداد على الموقع ✓' : 'تم إخفاء العداد عن الموقع ✓')
                setTimeout(() => setCounterSavedMsg(''), 2500)
              }}
            >
              {counterDraft.enabled ? 'إخفاء العداد الآن' : 'إظهار العداد الآن'}
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="طريقة الحساب"
              value={counterDraft.mode}
              onChange={(e) =>
                setCounterDraft({
                  ...counterDraft,
                  mode: e.target.value === 'with_base' ? 'with_base' : 'real',
                })
              }
              options={[
                { value: 'real', label: 'العدد الفعلي الحقيقي فقط' },
                { value: 'with_base', label: 'يبدأ من رقم أساسي تحدده + المسجلين الفعليين' },
              ]}
            />
            <Select
              label="الفئة المحسوبة"
              value={counterDraft.scope}
              onChange={(e) =>
                setCounterDraft({
                  ...counterDraft,
                  scope: e.target.value as MemberCounterSettings['scope'],
                })
              }
              options={[
                { value: 'total', label: 'الإجمالي (طلاب + مدربين + إدارة)' },
                { value: 'students', label: 'الطلاب فقط' },
                { value: 'instructors', label: 'المدربين فقط' },
              ]}
            />
            {counterDraft.mode === 'with_base' && (
              <Input
                label="الرقم الأساسي المضاف (مثال: 500)"
                type="number"
                min="0"
                dir="ltr"
                value={baseOffsetText}
                onChange={(e) => {
                  const val = e.target.value
                  setBaseOffsetText(val)
                  setCounterDraft({
                    ...counterDraft,
                    base_offset: Math.max(0, Number(val) || 0),
                  })
                }}
              />
            )}
            <Input
              label="النص الظاهر بجانب الرقم"
              value={counterDraft.label_ar}
              onChange={(e) => setCounterDraft({ ...counterDraft, label_ar: e.target.value })}
            />
          </div>

          {(() => {
            const realVal =
              counterDraft.scope === 'students'
                ? (liveCounts?.students_count ?? 0)
                : counterDraft.scope === 'instructors'
                  ? (liveCounts?.instructors_count ?? 0)
                  : (liveCounts?.total_count ?? 0)
            const previewVal =
              counterDraft.mode === 'with_base' ? counterDraft.base_offset + realVal : realVal
            return (
              <p className="rounded-xl bg-gold-50 p-3 text-xs font-bold text-navy-900 border border-gold-300">
                المعاينة للطلاب الآن:{' '}
                {counterDraft.enabled
                  ? `${previewVal.toLocaleString('ar-EG')} ${counterDraft.label_ar} (وأي شخص جديد يسجل يزيد +1 تلقائياً)`
                  : 'مخفي عن الزوار'}
              </p>
            )
          })()}

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="gold"
              loading={saveSetting.isPending}
              onClick={async () => {
                await saveSetting.mutateAsync({ key: 'member_counter', value: counterDraft })
                setCounterSavedMsg('تم حفظ إعدادات العداد ✓')
                setTimeout(() => setCounterSavedMsg(''), 2500)
              }}
            >
              حفظ إعدادات العداد
            </Button>
            {counterSavedMsg && <span className="text-xs font-bold text-emerald-700">{counterSavedMsg}</span>}
          </div>
        </div>
      </CollapsibleSection>

      {/* Users & avatar moderation */}
      <CollapsibleSection
        title="المستخدمون والأدوار"
        subtitle="اضغط هنا لفتح قائمة المستخدمين والبحث بالاسم أو أول حرف"
        badge={`${profiles.length} مستخدم`}
        icon={<Users className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="ابحث باسم الطالب أو أول حرف من اسمه أو رقم الهاتف..."
                className="w-full rounded-xl border border-navy-200 bg-white py-2.5 pr-9 pl-3 text-sm text-navy-900 focus:border-gold-400 focus:outline-none"
              />
            </div>
            {userSearch.trim() !== '' && filteredProfiles.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-navy-500">ترشيحات سريعة:</span>
                {filteredProfiles.slice(0, 8).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setUserSearch(p.full_name || p.phone)}
                    className="rounded-full border border-navy-200 bg-navy-50 px-2.5 py-0.5 font-semibold text-navy-800 hover:border-gold-400 hover:bg-gold-50"
                  >
                    {p.full_name || p.phone}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Table<Profile>
            data={filteredProfiles}
            getRowKey={(r) => r.id}
            columns={[
              {
                key: 'user',
                header: 'المستخدم',
                render: (r) => {
                  const av = avatarUrl(r.avatar_path)
                  return (
                    <button
                      type="button"
                      onClick={() => openUserModal(r)}
                      className="flex items-center gap-2.5 text-right hover:opacity-80"
                    >
                      {av && <img src={av} alt={r.full_name} className="h-9 w-9 shrink-0 rounded-full object-cover" />}
                      <div>
                        <p className="font-bold text-navy-950 underline decoration-gold-400/60 underline-offset-4">
                          {r.full_name || '—'}
                        </p>
                        <p className="text-xs text-navy-500" dir="ltr">{r.phone}</p>
                      </div>
                    </button>
                  )
                },
              },
              {
                key: 'edu',
                header: 'الصفة / المدرسة',
                render: (r) => (
                  <div className="space-y-0.5 text-xs">
                    <p className="font-medium text-navy-800">{occupationLabels[r.occupation]}</p>
                    {r.institution_name && <p className="text-navy-500">{r.institution_name}</p>}
                    {r.grade_level && <p className="text-navy-500">{gradeLabel(r.grade_level, r.education_stage)}</p>}
                  </div>
                ),
              },
              {
                key: 'role',
                header: 'الدور',
                render: (r) => (
                  <Select
                    value={r.role}
                    onChange={(e) => changeRole.mutate({ id: r.id, role: e.target.value as UserRole })}
                    options={Object.entries(roleLabels).map(([value, label]) => ({ value, label }))}
                    className="w-28 py-1.5 text-xs"
                  />
                ),
              },
              {
                key: 'photo',
                header: 'السجل والإجراء',
                render: (r) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openUserModal(r)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      السجل والصلاحيات
                    </Button>
                    {r.avatar_path && (
                      <Button size="sm" variant="danger" onClick={() => removeAvatar.mutate(r)}>
                        حذف الصورة
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>
      </CollapsibleSection>

      {/* User Full Activity, Certificates & Direct Message Modal */}
      {selectedUser && (
        <div
          onClick={() => setSelectedUser(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-navy-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-navy-950">{selectedUser.full_name || 'مستخدم'}</h3>
                <p className="text-xs text-navy-600">
                  <span dir="ltr">{selectedUser.phone || 'بدون هاتف'}</span> • {occupationLabels[selectedUser.occupation]} •{' '}
                  <strong>{selectedUser.points} نقطة</strong> • مسجل منذ {formatDateTimeAr(selectedUser.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingActivity ? (
              <p className="py-6 text-center text-sm text-navy-500">جاري تحميل سجل المستخدم...</p>
            ) : (
              <div className="space-y-5">
                {/* Direct Message Box */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!currentAdmin || !directMsgText.trim()) return
                    await sendDirectMsg.mutateAsync({
                      adminId: currentAdmin.id,
                      studentId: selectedUser.id,
                      body: directMsgText.trim(),
                    })
                    setDirectMsgText('')
                    setDirectMsgSent(true)
                    setTimeout(() => setDirectMsgSent(false), 3000)
                  }}
                  className="space-y-2 rounded-xl border border-gold-300 bg-gold-50/50 p-3.5"
                >
                  <label className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
                    <MessageSquare className="h-4 w-4 text-gold-600" />
                    إرسال رسالة مباشرة إلى {selectedUser.full_name} (تصل كإشعار على الموقع والتطبيق):
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={directMsgText}
                      onChange={(e) => setDirectMsgText(e.target.value)}
                      placeholder="اكتب رسالتك هنا..."
                      className="h-9 flex-1 rounded-xl border border-navy-200 bg-white px-3 text-xs"
                    />
                    <Button type="submit" size="sm" variant="gold" loading={sendDirectMsg.isPending}>
                      <Send className="h-3.5 w-3.5" />
                      إرسال
                    </Button>
                  </div>
                  {directMsgSent && (
                    <p className="text-xs font-bold text-emerald-700">تم إرسال الرسالة والإشعار بنجاح ✓</p>
                  )}
                  {selectedUser.phone && whatsappLink(selectedUser.phone) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={whatsappLink(selectedUser.phone)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        تواصل واتساب مباشر
                      </a>
                      <a
                        href={`tel:${selectedUser.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-50"
                      >
                        اتصال فون ({selectedUser.phone})
                      </a>
                    </div>
                  )}
                </form>

                {/* Interactive Granular Permissions Matrix */}
                {selectedUser.role !== 'admin' && (
                  <div className="space-y-3 rounded-2xl border border-navy-200 bg-navy-50/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-gold-600" />
                        <div>
                          <h4 className="text-sm font-bold text-navy-950">صلاحيات المستخدم المخصصة</h4>
                          <p className="text-[11px] text-navy-600">
                            اختر الأقسام والإجراءات المسموح بها لهذا المستخدم فقط (إضافة / تعديل / حذف / اعتماد).
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="gold"
                        loading={updatePerms.isPending}
                        onClick={async () => {
                          await updatePerms.mutateAsync({
                            id: selectedUser.id,
                            permissions: permDraft as Record<string, Record<string, boolean>>,
                          })
                          setPermSaved(true)
                          setTimeout(() => setPermSaved(false), 2500)
                        }}
                      >
                        {permSaved ? 'تم حفظ الصلاحيات ✓' : 'حفظ الصلاحيات'}
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-bold text-navy-600">قوالب جاهزة:</span>
                      {PERMISSION_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setPermDraft(preset.map)}
                          className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 font-semibold text-navy-800 hover:border-gold-400 hover:bg-gold-50"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {PERMISSION_SECTIONS.map((sec) => {
                        const currentSec = permDraft[sec.key] ?? {}
                        return (
                          <div key={sec.key} className="space-y-2 rounded-xl border border-navy-100 bg-white p-3">
                            <div>
                              <p className="text-xs font-bold text-navy-950">{sec.label}</p>
                              <p className="text-[10px] text-navy-500">{sec.desc}</p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {sec.actions.map((act) => {
                                const enabled = Boolean(currentSec[act.key])
                                return (
                                  <button
                                    key={act.key}
                                    type="button"
                                    onClick={() =>
                                      setPermDraft((prev) => ({
                                        ...prev,
                                        [sec.key]: {
                                          ...(prev[sec.key] ?? {}),
                                          [act.key]: !enabled,
                                        },
                                      }))
                                    }
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                                      enabled
                                        ? 'border-gold-400 bg-navy-900 text-gold-300 shadow-xs'
                                        : 'border-navy-200 bg-navy-50/50 text-navy-600 hover:bg-navy-100'
                                    }`}
                                  >
                                    {enabled && <Check className="h-3 w-3" />}
                                    {act.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Certificates & Sharing Details */}
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                    <Award className="h-4 w-4 text-gold-600" />
                    الشهادات المستخرجة وحالة الطباعة والمشاركة ({userActivity?.certificates.length ?? 0})
                  </h4>
                  {!userActivity?.certificates.length ? (
                    <p className="rounded-xl bg-navy-50/50 p-3 text-xs text-navy-500">لم يستخرج أي شهادة بعد.</p>
                  ) : (
                    <div className="space-y-2">
                      {userActivity.certificates.map((c) => {
                        const prints = Number(c.print_count) || 0
                        const shares = (c.share_counts && typeof c.share_counts === 'object' ? c.share_counts : {}) as Record<string, number>
                        const shareNames: Record<string, string> = {
                          linkedin: 'LinkedIn',
                          whatsapp: 'واتساب',
                          facebook: 'فيسبوك',
                          email: 'إيميل',
                        }
                        const activeShares = Object.entries(shares).filter(([, n]) => Number(n) > 0)
                        return (
                          <div key={c.id} className="rounded-xl border border-navy-100 bg-navy-50/30 p-3 text-xs space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-navy-950">{c.title_ar}</span>
                              <StatusBadge
                                status={c.status === 'issued' ? 'approved' : c.status === 'rejected' ? 'rejected' : 'pending'}
                                label={
                                  c.status === 'issued'
                                    ? 'صادرة'
                                    : c.status === 'pending_fee'
                                      ? 'بانتظار الرسوم'
                                      : c.status === 'rejected'
                                        ? 'محجوبة'
                                        : 'قيد المراجعة'
                                }
                              />
                            </div>
                            <p className="text-[11px] text-navy-600">
                              الكود: <strong dir="ltr">{c.cert_code}</strong> • الطباعة:{' '}
                              <strong>{prints > 0 ? `${prints} مرة` : 'لم تُطبع بعد'}</strong> • المشاركة:{' '}
                              <strong>
                                {activeShares.length > 0
                                  ? activeShares.map(([k, v]) => `${shareNames[k] ?? k} (${v})`).join('، ')
                                  : 'لم يشاركها بعد'}
                              </strong>
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Courses, Scholarships & Orders */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <h4 className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                      <BookOpen className="h-4 w-4 text-navy-700" />
                      الدورات المشترك بها ({userActivity?.enrollments.length ?? 0})
                    </h4>
                    {!userActivity?.enrollments.length ? (
                      <p className="rounded-xl bg-navy-50/50 p-3 text-xs text-navy-500">لا توجد اشتراكات دورات.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {userActivity.enrollments.map((e) => (
                          <div key={e.id} className="flex items-center justify-between gap-2 rounded-xl border border-navy-100 p-2.5 text-xs">
                            <span className="font-semibold text-navy-900">{e.courses?.title_ar ?? 'دورة'}</span>
                            <StatusBadge status={e.status as 'pending' | 'approved' | 'rejected' | 'cancelled'} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-navy-900">
                      سجل الامتحانات ({userActivity?.attempts.length ?? 0})
                    </h4>
                    {!userActivity?.attempts.length ? (
                      <p className="rounded-xl bg-navy-50/50 p-3 text-xs text-navy-500">لم يمتحن بعد.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {userActivity.attempts.map((a) => (
                          <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-navy-100 p-2.5 text-xs">
                            <span className="font-semibold text-navy-900">{a.exams?.title_ar ?? 'امتحان'}</span>
                            <span className={`rounded-lg px-2 py-0.5 font-bold ${a.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
                              {a.score}% {a.passed ? '✓' : '✗'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Scholarships & Products */}
                {((userActivity?.scholarships.length ?? 0) > 0 || (userActivity?.orders.length ?? 0) > 0) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {userActivity?.scholarships.map((s) => (
                      <div key={s.id} className="flex items-center justify-between rounded-xl border border-gold-200 bg-gold-50/40 p-2.5 text-xs">
                        <span className="font-bold text-navy-900">{s.scholarship_programs?.title_ar ?? 'المنحة الشاملة'}</span>
                        <StatusBadge status={s.status as 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed'} />
                      </div>
                    ))}
                    {userActivity?.orders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between rounded-xl border border-navy-100 p-2.5 text-xs">
                        <span className="font-semibold text-navy-900">
                          {o.products?.title_ar ?? 'منتج'} ({formatEgp(o.amount_egp)})
                        </span>
                        <StatusBadge status={o.status as 'pending' | 'approved' | 'rejected' | 'cancelled'} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
