import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Building2, Eye, Landmark, Palette, Search, Settings, Users } from 'lucide-react'
import { AdminUserInspectorModal } from '@/components/AdminUserInspectorModal'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, Input, Select } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAllProfiles, useChangeRole, useRemoveAvatar } from '@/features/profile/useProfile'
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
import type { BankTransferSettings, Profile, SiteSettings, SocialLink, UserRole } from '@/types/db'

export function AdminSettingsPage() {
  const { data: siteData } = useSiteSettings()
  const { data: bankData } = useBankSettings()
  const { data: themeData } = useThemeSettings()
  const { data: counterData } = useMemberCounterSettings()
  const { data: liveCounts } = usePublicMemberCounts()
  const { data: profiles = [] } = useAllProfiles()
  const saveSetting = useSaveSetting()
  const changeRole = useChangeRole()
  const removeAvatar = useRemoveAvatar()
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null)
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
                      الملف الشامل والرسائل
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
      <AdminUserInspectorModal user={selectedUser} onClose={() => setSelectedUser(null)} />
    </div>
  )
}
