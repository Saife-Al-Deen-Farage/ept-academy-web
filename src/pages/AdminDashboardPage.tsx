import { useState } from 'react'
import { AlertCircle, Bell, Download, Inbox, Trash2 } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useCourses } from '@/features/courses/useCourses'
import { useAllExamsAdmin } from '@/features/exams/useExams'
import { useProducts } from '@/features/products/useProducts'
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
import { useAdminSupportInbox } from '@/features/support/useSupportMessages'
import { downloadExcel } from '@/lib/csv'
import { paymentMethodLabels, revenueSourceLabels } from '@/lib/labels'
import { formatDateTimeAr, formatEgp } from '@/lib/utils'
import type { RevenueEntry } from '@/types/db'

export function AdminDashboardPage() {
  const [range, setRange] = useState<RevenueRange>('30d')
  const [selectedMonth, setSelectedMonth] = useState('')
  const { data: counts } = useAdminCounts()
  const { data: entries = [], isLoading } = useRevenueEntries(range, selectedMonth)
  const deleteRevenue = useDeleteRevenueEntry()
  const { data: courses = [] } = useCourses(true)
  const { data: products = [] } = useProducts(true)
  const { data: exams = [] } = useAllExamsAdmin()
  const { data: schedules = [] } = useSchedules()
  const { data: bank } = useBankSettings()
  const { data: inboxRows = [] } = useAdminSupportInbox(true)
  const unreadSupportCount = inboxRows.filter((m) => m.sender_role === 'student' && !m.is_read_by_admin).length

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

  const summary = summarizeRevenue(entries)
  const items = revenueByItem(entries)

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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">لوحة تحكم الإدارة</h1>
          <p className="text-xs text-navy-500">متابعة الطلبات المعلقة والإيرادات المعتمدة</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/admin/courses" size="sm" variant="outline">الدورات</ButtonLink>
          <ButtonLink to="/admin/scholarship" size="sm" variant="outline">المنحة الشاملة</ButtonLink>
          <ButtonLink to="/admin/products" size="sm" variant="outline">المنتجات</ButtonLink>
          <ButtonLink to="/admin/content" size="sm" variant="outline">الإعلانات والشرف</ButtonLink>
          <ButtonLink to="/admin/promo" size="sm" variant="outline">الأكواد والإشعارات</ButtonLink>
          <ButtonLink to="/admin/exams" size="sm" variant="outline">الامتحانات والشهادات</ButtonLink>
          <ButtonLink to="/admin/schedule" size="sm" variant="outline">جدول المواعيد</ButtonLink>
          <ButtonLink to="/admin/community" size="sm" variant="outline">المدربين والغرف</ButtonLink>
          <ButtonLink to="/admin/settings" size="sm" variant="outline">الإعدادات والمستخدمين</ButtonLink>
          <ButtonLink to="/admin/inbox" size="sm" variant={unreadSupportCount > 0 ? 'gold' : 'outline'}>
            <Inbox className="h-3.5 w-3.5" />
            الإنبوكس {unreadSupportCount > 0 ? `(${unreadSupportCount})` : ''}
          </ButtonLink>
        </div>
      </div>

      {/* Unread Student Support Messages Alert */}
      {unreadSupportCount > 0 && (
        <Card className="border-rose-300 bg-rose-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-950">
            <Bell className="h-5 w-5 animate-pulse text-rose-600" />
            <div>
              <p className="text-sm font-bold">
                لديك {unreadSupportCount} رسالة جديدة غير مقروءة من الطلاب في الإنبوكس!
              </p>
              <p className="text-xs text-rose-800">
                يمكنك عرض اسم الطالب وإيميله ورقم هاتفه والرد عليه مباشرة من صندوق الرسائل.
              </p>
            </div>
          </div>
          <ButtonLink to="/admin/inbox" size="sm" variant="gold">
            فتح صندوق الرسائل ({unreadSupportCount})
          </ButtonLink>
        </Card>
      )}

      {/* Missing items / readiness alert */}
      {missingAlerts.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/80 space-y-3">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <h2 className="text-base font-bold">إشعارات وتنبيهات: حاجات ناقصة أو فاضية تحتاج إكمالها</h2>
          </div>
          <div className="space-y-2">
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
        </Card>
      )}

      {/* Pending counters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="space-y-1">
          <p className="text-xs text-navy-500">طلبات الدورات المعلقة</p>
          <p className="text-2xl font-bold text-navy-950">{counts?.enrollments ?? 0}</p>
          <ButtonLink to="/admin/enrollments" size="sm" variant="ghost" className="px-0">مراجعة الطلبات ←</ButtonLink>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-navy-500">إيصالات الدفع المعلقة</p>
          <p className="text-2xl font-bold text-navy-950">{counts?.payments ?? 0}</p>
          <ButtonLink to="/admin/payments" size="sm" variant="ghost" className="px-0">مراجعة الإيصالات ←</ButtonLink>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-navy-500">طلبات المنحة المعلقة</p>
          <p className="text-2xl font-bold text-navy-950">{counts?.scholarships ?? 0}</p>
          <ButtonLink to="/admin/scholarship" size="sm" variant="ghost" className="px-0">مراجعة المنحة ←</ButtonLink>
        </Card>
        <Card className="space-y-1">
          <p className="text-xs text-navy-500">طلبات المنتجات المعلقة</p>
          <p className="text-2xl font-bold text-navy-950">{counts?.orders ?? 0}</p>
          <ButtonLink to="/admin/products" size="sm" variant="ghost" className="px-0">مراجعة الطلبات ←</ButtonLink>
        </Card>
        <Card tone="navy" className="space-y-1">
          <p className="text-xs text-navy-200">إجمالي الطلاب المسجلين</p>
          <p className="text-2xl font-bold text-gold-400">{counts?.students ?? 0}</p>
          <ButtonLink to="/admin/settings" size="sm" variant="light" className="mt-1">إدارة المستخدمين</ButtonLink>
        </Card>
      </div>

      {/* Revenue section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">تقرير الإيرادات المعتمدة</h2>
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
            <p className="text-2xl font-bold text-navy-950">{formatEgp(summary.total)}</p>
            <p className="text-xs text-navy-600">{summary.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">الكورسات</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.course.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.course.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">المنحة الشاملة</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.scholarship.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.scholarship.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">المنتجات الرقمية</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.product.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.product.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">الشهادات</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.certificate.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.certificate.count} عملية</p>
          </Card>
        </div>

        {items.length > 0 && (
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-navy-900">التحصيل حسب كل بند</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-xl bg-navy-50/70 px-3 py-2 text-xs">
                  <span className="font-medium text-navy-900 truncate">
                    {revenueSourceLabels[item.source]} — {item.title} ({item.count})
                  </span>
                  <strong className="text-navy-950 shrink-0">{formatEgp(item.total)}</strong>
                </div>
              ))}
            </div>
          </Card>
        )}

        {isLoading ? (
          <p className="text-sm text-navy-500">جاري تحميل الإيرادات...</p>
        ) : entries.length === 0 ? (
          <EmptyState title="لا توجد إيرادات معتمدة في هذه الفترة" />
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
                key: 'actions',
                header: 'حذف',
                render: (r) => (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={deleteRevenue.isPending}
                    onClick={() => {
                      if (window.confirm(`هل تريد حذف هذه العملية (${r.item_title || revenueSourceLabels[r.source]} - ${formatEgp(r.amount_egp)}) من الحسابات؟`)) {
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
      </section>
    </div>
  )
}
