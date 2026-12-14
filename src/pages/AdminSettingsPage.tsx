import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Select } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAllProfiles, useChangeRole, useRemoveAvatar } from '@/features/profile/useProfile'
import {
  emptyBankSettings,
  emptySiteSettings,
  useBankSettings,
  useSaveSetting,
  useSiteSettings,
} from '@/features/settings/useSettings'
import { gradeLabel, occupationLabels, roleLabels } from '@/lib/labels'
import { avatarUrl } from '@/lib/storage'
import type { BankTransferSettings, Profile, SiteSettings, SocialLink, UserRole } from '@/types/db'

export function AdminSettingsPage() {
  const { data: siteData } = useSiteSettings()
  const { data: bankData } = useBankSettings()
  const { data: profiles = [] } = useAllProfiles()
  const saveSetting = useSaveSetting()
  const changeRole = useChangeRole()
  const removeAvatar = useRemoveAvatar()

  const [site, setSite] = useState<SiteSettings>(emptySiteSettings)
  const [bank, setBank] = useState<BankTransferSettings>(emptyBankSettings)
  const [savedMsg, setSavedMsg] = useState('')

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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form onSubmit={handleSaveSite} className="space-y-4">
            <h2 className="text-lg font-bold text-navy-900">بيانات الأكاديمية والتواصل</h2>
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
        </Card>

        <Card>
          <form onSubmit={handleSaveBank} className="space-y-4">
            <h2 className="text-lg font-bold text-navy-900">بيانات التحويل البنكي والمحافظ</h2>
            <Input label="رقم فودافون كاش" value={bank.vodafone_cash} onChange={(e) => setBank({ ...bank, vodafone_cash: e.target.value })} dir="ltr" />
            <Input label="حساب إنستاباي (InstaPay)" value={bank.instapay} onChange={(e) => setBank({ ...bank, instapay: e.target.value })} dir="ltr" />
            <Input label="اسم البنك" value={bank.bank_name} onChange={(e) => setBank({ ...bank, bank_name: e.target.value })} />
            <Input label="اسم صاحب الحساب" value={bank.account_name} onChange={(e) => setBank({ ...bank, account_name: e.target.value })} />
            <Input label="رقم الحساب" value={bank.account_number} onChange={(e) => setBank({ ...bank, account_number: e.target.value })} dir="ltr" />
            <Input label="IBAN" value={bank.iban} onChange={(e) => setBank({ ...bank, iban: e.target.value })} dir="ltr" />
            <Button type="submit" variant="gold" loading={saveSetting.isPending}>حفظ بيانات التحويل</Button>
          </form>
        </Card>
      </div>

      {/* Users & avatar moderation */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">المستخدمون والأدوار ({profiles.length})</h2>
        <Table<Profile>
          data={profiles}
          getRowKey={(r) => r.id}
          columns={[
            {
              key: 'user',
              header: 'المستخدم',
              render: (r) => {
                const av = avatarUrl(r.avatar_path)
                return (
                  <div className="flex items-center gap-2.5">
                    {av && <img src={av} alt={r.full_name} className="h-9 w-9 rounded-full object-cover shrink-0" />}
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
                <div className="text-xs space-y-0.5">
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
      </section>
    </div>
  )
}
