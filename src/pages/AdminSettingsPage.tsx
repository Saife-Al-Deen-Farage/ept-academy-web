import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Building2, Landmark, Palette, Search, Settings, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Input, Select } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAllProfiles, useChangeRole, useRemoveAvatar } from '@/features/profile/useProfile'
import {
  defaultThemeSettings,
  emptyBankSettings,
  emptySiteSettings,
  useBankSettings,
  useSaveSetting,
  useSiteSettings,
  useThemeSettings,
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
  const { data: profiles = [] } = useAllProfiles()
  const saveSetting = useSaveSetting()
  const changeRole = useChangeRole()
  const removeAvatar = useRemoveAvatar()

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
                    <div className="flex items-center gap-2.5">
                      {av && <img src={av} alt={r.full_name} className="h-9 w-9 shrink-0 rounded-full object-cover" />}
                      <div>
                        <p className="font-bold text-navy-950">{r.full_name || '—'}</p>
                        <p className="text-xs text-navy-500" dir="ltr">{r.phone}</p>
                      </div>
                    </div>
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
                header: 'الصورة',
                render: (r) =>
                  r.avatar_path ? (
                    <Button size="sm" variant="danger" onClick={() => removeAvatar.mutate(r)}>
                      حذف الصورة
                    </Button>
                  ) : (
                    <span className="text-xs text-navy-400">—</span>
                  ),
              },
            ]}
          />
        </div>
      </CollapsibleSection>
    </div>
  )
}
