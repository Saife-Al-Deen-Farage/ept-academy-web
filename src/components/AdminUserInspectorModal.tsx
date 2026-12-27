import { useEffect, useState } from 'react'
import {
  Award,
  BookOpen,
  Check,
  CreditCard,
  Crown,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  ShoppingBag,
  Video,
  X,
} from 'lucide-react'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { PERMISSION_PRESETS, PERMISSION_SECTIONS, type UserPermissionsMap } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/useAuth'
import { useAdminUserActivity, useUpdateUserPermissions } from '@/features/profile/useProfile'
import { useSendAdminSupportReply } from '@/features/support/useSupportMessages'
import { gradeLabel, occupationLabels, paymentMethodLabels, roleLabels } from '@/lib/labels'
import { avatarUrl } from '@/lib/storage'
import { formatDateAr, formatDateTimeAr, formatEgp, whatsappLink } from '@/lib/utils'
import type { Profile } from '@/types/db'

interface AdminUserInspectorModalProps {
  user: Profile | null
  onClose: () => void
}

const purposeLabels: Record<string, string> = {
  course: 'دورة تدريبية',
  scholarship: 'المنحة الشاملة / الدبلومة',
  certificate: 'رسوم شهادة',
}

export function AdminUserInspectorModal({ user, onClose }: AdminUserInspectorModalProps) {
  const { user: currentAdmin } = useAuth()
  const { data: userActivity, isLoading: loadingActivity } = useAdminUserActivity(user?.id)
  const updatePerms = useUpdateUserPermissions()
  const sendDirectMsg = useSendAdminSupportReply()

  const [directMsgText, setDirectMsgText] = useState('')
  const [directMsgSent, setDirectMsgSent] = useState(false)
  const [permDraft, setPermDraft] = useState<UserPermissionsMap>({})
  const [permSaved, setPermSaved] = useState(false)

  useEffect(() => {
    if (user) {
      setDirectMsgText('')
      setDirectMsgSent(false)
      setPermDraft((user.permissions && typeof user.permissions === 'object' ? user.permissions : {}) as UserPermissionsMap)
      setPermSaved(false)
    }
  }, [user?.id])

  if (!user) return null

  const av = avatarUrl(user.avatar_path)
  const wa = user.phone ? whatsappLink(user.phone) : null
  const openCoursesCount = userActivity?.openCourses.length ?? 0
  const totalEnrollmentsCount = userActivity?.enrollments.length ?? 0
  const certsCount = userActivity?.certificates.length ?? 0
  const attemptsCount = userActivity?.attempts.length ?? 0
  const ordersCount = userActivity?.orders.length ?? 0
  const diplomasAndVipCount = (userActivity?.scholarships.length ?? 0) + (userActivity?.vipSubscriptions.length ?? 0)
  const openUserRoomsCount = userActivity?.userRooms.filter((r) => r.isOpenForUser).length ?? 0
  const totalUserRoomsCount = userActivity?.userRooms.length ?? 0
  const totalApprovedPaid = userActivity?.totalApprovedPaid ?? 0

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-4xl space-y-4 overflow-y-auto rounded-3xl border border-navy-200 bg-white p-4 shadow-2xl sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-navy-100 pb-4">
          <div className="flex items-start gap-3 min-w-0">
            {av ? (
              <img src={av} alt={user.full_name} className="h-12 w-12 shrink-0 rounded-full border border-navy-200 object-cover" />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-900 text-base font-extrabold text-gold-400">
                {(user.full_name || '؟').trim().charAt(0)}
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-extrabold text-navy-950">{user.full_name || 'مستخدم'}</h3>
                <Pill tone={user.role === 'admin' ? 'gold' : user.role === 'instructor' ? 'approved' : 'neutral'}>
                  {roleLabels[user.role]}
                </Pill>
                <Pill tone="gold">{user.points} نقطة</Pill>
                {user.signup_promo_code && (
                  <Pill tone="approved">
                    سجّل بكود: <span dir="ltr">{user.signup_promo_code}</span>
                  </Pill>
                )}
              </div>
              <p className="text-xs text-navy-600">
                <span dir="ltr">{user.phone || 'بدون هاتف'}</span> • {occupationLabels[user.occupation]}
                {user.institution_name ? ` • ${user.institution_name}` : ''}
                {user.grade_level ? ` • ${gradeLabel(user.grade_level, user.education_stage)}` : ''}
              </p>
              <p className="text-[11px] text-navy-500">
                مسجل منذ: {formatDateTimeAr(user.created_at)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-xl p-1.5 text-navy-500 transition hover:bg-navy-100 hover:text-navy-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Direct Message Box */}
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!currentAdmin || !directMsgText.trim()) return
            await sendDirectMsg.mutateAsync({
              adminId: currentAdmin.id,
              studentId: user.id,
              body: directMsgText.trim(),
            })
            setDirectMsgText('')
            setDirectMsgSent(true)
            setTimeout(() => setDirectMsgSent(false), 3000)
          }}
          className="space-y-2.5 rounded-2xl border border-gold-300 bg-gold-50/60 p-3.5"
        >
          <label className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
            <MessageSquare className="h-4 w-4 text-gold-600" />
            إرسال رسالة مباشرة إلى {user.full_name || 'المستخدم'} (تصل كإشعار على الموقع والتطبيق):
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={directMsgText}
              onChange={(e) => setDirectMsgText(e.target.value)}
              placeholder="اكتب رسالتك هنا..."
              className="h-10 min-w-[200px] flex-1 rounded-xl border border-navy-200 bg-white px-3 text-xs text-navy-950 focus:border-gold-400 focus:outline-none"
            />
            <Button type="submit" size="sm" variant="gold" loading={sendDirectMsg.isPending}>
              <Send className="h-3.5 w-3.5" />
              إرسال
            </Button>
          </div>
          {directMsgSent && (
            <p className="text-xs font-bold text-emerald-700">تم إرسال الرسالة والإشعار بنجاح ✓</p>
          )}
          {user.phone && (wa || user.phone) && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {wa && (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  تواصل واتساب مباشر
                </a>
              )}
              <a
                href={`tel:${user.phone}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-50"
              >
                <Phone className="h-3.5 w-3.5" />
                اتصال فون (<span dir="ltr">{user.phone}</span>)
              </a>
            </div>
          )}
        </form>

        {loadingActivity ? (
          <p className="py-8 text-center text-sm text-navy-500">جاري تحميل الملف الشامل للمستخدم...</p>
        ) : (
          <div className="space-y-4">
            {/* 6-Tile Executive Summary Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-center">
                <p className="text-[11px] font-semibold text-navy-600">الدورات المفتوحة</p>
                <p className="mt-1 text-lg font-extrabold text-navy-950 tabular-nums">{openCoursesCount}</p>
                <p className="text-[10px] text-navy-500">من {totalEnrollmentsCount} طلب</p>
              </div>
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-center">
                <p className="text-[11px] font-semibold text-navy-600">الشهادات</p>
                <p className="mt-1 text-lg font-extrabold text-navy-950 tabular-nums">{certsCount}</p>
                <p className="text-[10px] text-navy-500">{attemptsCount} محاولة امتحان</p>
              </div>
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-center">
                <p className="text-[11px] font-semibold text-navy-600">المنتجات</p>
                <p className="mt-1 text-lg font-extrabold text-navy-950 tabular-nums">{ordersCount}</p>
                <p className="text-[10px] text-navy-500">طلب شراء</p>
              </div>
              <div className="rounded-2xl border border-gold-200 bg-gold-50/60 p-3 text-center">
                <p className="text-[11px] font-semibold text-navy-700">الدبلومة و VIP</p>
                <p className="mt-1 text-lg font-extrabold text-navy-950 tabular-nums">{diplomasAndVipCount}</p>
                <p className="text-[10px] text-navy-600">
                  {userActivity?.scholarships.length ?? 0} منحة • {userActivity?.vipSubscriptions.length ?? 0} VIP
                </p>
              </div>
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-center">
                <p className="text-[11px] font-semibold text-navy-600">الغرف المرتبطة</p>
                <p className="mt-1 text-lg font-extrabold text-navy-950 tabular-nums">{openUserRoomsCount}</p>
                <p className="text-[10px] text-navy-500">مفتوحة من {totalUserRoomsCount}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
                <p className="text-[11px] font-semibold text-emerald-800">المدفوع المعتمد</p>
                <p className="mt-1 text-base font-extrabold text-emerald-800 tabular-nums">
                  {formatEgp(totalApprovedPaid)}
                </p>
                <p className="text-[10px] text-emerald-700">{userActivity?.payments.length ?? 0} حركة</p>
              </div>
            </div>

            {/* 1. Open Courses & Enrollments */}
            <CollapsibleSection
              title="الدورات المفتوحة له وطلبات التسجيل"
              subtitle="الدورات المقبولة والمفتوحة حالياً مع موقف سداد الرسوم، والطلبات الأخرى"
              icon={<BookOpen className="h-4 w-4" />}
              badge={`${openCoursesCount} مفتوحة / ${totalEnrollmentsCount}`}
              defaultOpen={false}
            >
              <div className="space-y-4">
                <div className="space-y-2">
                  <h5 className="text-xs font-extrabold text-emerald-800">
                    الدورات المفتوحة له حالياً (مقبول: {openCoursesCount})
                  </h5>
                  {!userActivity?.openCourses.length ? (
                    <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">لا توجد دورات مفتوحة حالياً.</p>
                  ) : (
                    <div className="space-y-2">
                      {userActivity.openCourses.map((e) => (
                        <div key={e.id} className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-navy-950">{e.courseTitle}</span>
                            <StatusBadge status="approved" label="مفتوحة" />
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-navy-700">
                            <span>السعر: <strong>{formatEgp(e.coursePrice)}</strong></span>
                            {e.coursePrice <= 0 || e.remaining <= 0 ? (
                              <span className="font-bold text-emerald-700">مسدد بالكامل ✓</span>
                            ) : (
                              <>
                                <span>المعتمد: <strong>{formatEgp(e.paidCash)}</strong></span>
                                {e.pendingCash > 0 && (
                                  <span className="font-bold text-amber-800">قيد المراجعة: {formatEgp(e.pendingCash)}</span>
                                )}
                                <span className="font-bold text-rose-700">
                                  المتبقي: {formatEgp(e.pendingCash > 0 ? e.remainingAfterPending : e.remaining)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {userActivity && userActivity.otherEnrollments.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-extrabold text-navy-700">
                      طلبات تسجيل أخرى (معلقة / مرفوضة / ملغاة: {userActivity.otherEnrollments.length})
                    </h5>
                    <div className="space-y-1.5">
                      {userActivity.otherEnrollments.map((e) => (
                        <div key={e.id} className="rounded-xl border border-navy-100 bg-navy-50/30 p-2.5 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-navy-900">{e.courseTitle}</span>
                            <StatusBadge status={e.status as 'pending' | 'rejected' | 'cancelled'} />
                          </div>
                          <p className="text-[11px] text-navy-500">
                            تاريخ الطلب: {formatDateAr(e.requested_at)}
                            {e.decision_reason ? ` • السبب: ${e.decision_reason}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CollapsibleSection>

            {/* 2. Certificates & Exams */}
            <CollapsibleSection
              title="الشهادات والامتحانات"
              subtitle="الشهادات المستخرجة، الساعات التدريبية، الطباعة والمشاركة، ومحاولات الامتحانات"
              icon={<Award className="h-4 w-4" />}
              badge={`${certsCount} شهادة • ${attemptsCount} امتحان`}
              defaultOpen={false}
            >
              <div className="space-y-4">
                <div className="space-y-2">
                  <h5 className="text-xs font-extrabold text-navy-800">الشهادات ({certsCount})</h5>
                  {!userActivity?.certificates.length ? (
                    <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">لم يستخرج أي شهادة بعد.</p>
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
                          <div key={c.id} className="space-y-1.5 rounded-xl border border-navy-100 bg-navy-50/30 p-3 text-xs">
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
                              الكود: <strong dir="ltr">{c.cert_code}</strong>
                              {c.training_hours ? <> • الساعات: <strong>{c.training_hours} ساعة</strong></> : null}
                              {' '}• الطباعة: <strong>{prints > 0 ? `${prints} مرة` : 'لم تُطبع بعد'}</strong>
                              {' '}• المشاركة:{' '}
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

                <div className="space-y-2">
                  <h5 className="text-xs font-extrabold text-navy-800">سجل الامتحانات ({attemptsCount})</h5>
                  {!userActivity?.attempts.length ? (
                    <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">لم يمتحن بعد.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {userActivity.attempts.map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-navy-100 p-2.5 text-xs">
                          <div>
                            <p className="font-semibold text-navy-900">{a.exams.title_ar}</p>
                            <p className="text-[10px] text-navy-500">{formatDateTimeAr(a.submitted_at)}</p>
                          </div>
                          <span className={`rounded-lg px-2 py-0.5 font-bold ${a.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
                            {a.score}% {a.passed ? '✓' : '✗'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CollapsibleSection>

            {/* 3. Scholarships / Diplomas & VIP */}
            <CollapsibleSection
              title="الدبلومة / المنحة الشاملة واشتراكات VIP"
              subtitle="طلبات المنحة والأقساط، العضوية الذهبية، وباقات VIP الشهرية"
              icon={<Crown className="h-4 w-4" />}
              badge={diplomasAndVipCount}
              defaultOpen={false}
            >
              <div className="space-y-3">
                {!diplomasAndVipCount ? (
                  <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">
                    غير مشترك في الدبلومة/المنحة الشاملة أو باقات VIP حالياً.
                  </p>
                ) : (
                  <>
                    {userActivity?.scholarships.map((s) => (
                      <div key={s.id} className="space-y-1 rounded-xl border border-gold-300 bg-gold-50/50 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-navy-950">
                            {s.scholarship_programs?.title_ar ?? 'المنحة الشاملة / الدبلومة'}
                          </span>
                          <StatusBadge status={s.status as 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed'} />
                        </div>
                        <p className="text-[11px] text-navy-700">
                          الإجمالي: <strong>{formatEgp(s.total_price_egp)}</strong> • عدد الأقساط: <strong>{s.installments_count}</strong> • تاريخ الطلب: {formatDateAr(s.requested_at)}
                        </p>
                        {s.status === 'approved' && (
                          <p className="text-[11px] font-bold text-amber-800">★ عضو ذهبي معتمد في الأكاديمية</p>
                        )}
                      </div>
                    ))}
                    {userActivity?.vipSubscriptions.map((v) => (
                      <div key={v.id} className="space-y-1 rounded-xl border border-navy-200 bg-navy-50/40 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-navy-950">
                            باقة VIP: {v.vip_plans?.title_ar ?? 'عضوية VIP'}
                          </span>
                          <StatusBadge status={v.status} />
                        </div>
                        <p className="text-[11px] text-navy-700">
                          المبلغ: <strong>{formatEgp(v.amount_egp)}</strong>
                          {v.ends_at ? <> • تنتهي في: <strong>{formatDateAr(v.ends_at)}</strong></> : null}
                          {' '}• تاريخ الطلب: {formatDateAr(v.created_at)}
                        </p>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </CollapsibleSection>

            {/* 4. Live Rooms */}
            <CollapsibleSection
              title="الغرف المباشرة (المشترك بها والمفتوحة له)"
              subtitle="الغرف المضاف إليها أو اشتراكات التذاكر أو الحضور، بالإضافة للغرف العامة المتاحة"
              icon={<Video className="h-4 w-4" />}
              badge={`${openUserRoomsCount} مفتوحة / ${totalUserRoomsCount}`}
              defaultOpen={false}
            >
              <div className="space-y-3">
                {!userActivity?.userRooms.length ? (
                  <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">
                    لا توجد غرف خاصة أو تذاكر أو سجل حضور خاص بهذا المستخدم.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {userActivity.userRooms.map((r) => (
                      <div key={r.roomId} className="space-y-1.5 rounded-xl border border-navy-100 bg-navy-50/30 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-navy-950">{r.title_ar}</span>
                          <StatusBadge
                            status={r.isOpenForUser ? 'approved' : 'pending'}
                            label={r.isOpenForUser ? 'مفتوحة له ✓' : r.is_active ? 'مغلقة / معلقة' : 'غرفة غير نشطة'}
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {r.accessTags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-navy-200 bg-white px-2 py-0.5 text-[10px] font-bold text-navy-700"
                            >
                              {tag}
                            </span>
                          ))}
                          {r.is_paid && (
                            <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-bold text-navy-900">
                              مدفوعة ({formatEgp(r.approved_price_egp)})
                            </span>
                          )}
                          {r.is_members_only && (
                            <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[10px] font-bold text-navy-800">
                              خاصة بأعضاء محددين
                            </span>
                          )}
                        </div>
                        {r.attendedAt && (
                          <p className="text-[11px] text-navy-500">آخر حضور مسجل: {formatDateTimeAr(r.attendedAt)}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {userActivity && userActivity.publicOpenRooms.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs space-y-1.5">
                    <p className="font-bold text-emerald-800">
                      غرف عامة مجانية مفتوحة لكل الطلاب حالياً ({userActivity.publicOpenRooms.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {userActivity.publicOpenRooms.map((r) => (
                        <span
                          key={r.id}
                          className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-800"
                        >
                          {r.title_ar}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CollapsibleSection>

            {/* 5. Purchased Products */}
            <CollapsibleSection
              title="المنتجات والملخصات المشتراة"
              subtitle="جميع طلبات المنتجات الرقمية والملخصات"
              icon={<ShoppingBag className="h-4 w-4" />}
              badge={ordersCount}
              defaultOpen={false}
            >
              {!userActivity?.orders.length ? (
                <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">لم يشترِ أي منتج بعد.</p>
              ) : (
                <div className="space-y-2">
                  {userActivity.orders.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 p-3 text-xs">
                      <div>
                        <p className="font-bold text-navy-950">{o.products?.title_ar ?? 'منتج رقمي'}</p>
                        <p className="text-[11px] text-navy-500">
                          {formatEgp(o.amount_egp)} • {formatDateTimeAr(o.submitted_at)}
                        </p>
                      </div>
                      <StatusBadge status={o.status as 'pending' | 'approved' | 'rejected' | 'cancelled'} />
                    </div>
                  ))}
                </div>
              )}
            </CollapsibleSection>

            {/* 6. Payment Ledger */}
            <CollapsibleSection
              title="سجل المدفوعات والتحويلات"
              subtitle="كل إيصالات الدفع المرسلة (الدورات، المنحة، الشهادات)"
              icon={<CreditCard className="h-4 w-4" />}
              badge={userActivity?.payments.length ?? 0}
              defaultOpen={false}
            >
              {!userActivity?.payments.length ? (
                <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">لا توجد مدفوعات مسجلة.</p>
              ) : (
                <div className="space-y-2">
                  {userActivity.payments.map((p) => (
                    <div key={p.id} className="space-y-1 rounded-xl border border-navy-100 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-navy-950">
                          {p.courseTitle
                            ? p.courseTitle
                            : p.purpose === 'scholarship' && p.installment_number
                              ? `${purposeLabels[p.purpose]} — قسط ${p.installment_number}`
                              : purposeLabels[p.purpose] ?? p.purpose}
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="text-[11px] text-navy-600">
                        المبلغ: <strong>{formatEgp(p.amount_egp)}</strong>
                        {p.discount_egp > 0 ? <> • خصم: <strong>{formatEgp(p.discount_egp)}</strong></> : null}
                        {' '}• {paymentMethodLabels[p.method] ?? p.method} • {formatDateTimeAr(p.submitted_at)}
                      </p>
                      {p.promoCode && (
                        <p className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          كود الخصم: <span dir="ltr">{p.promoCode}</span>
                          {p.promoAffiliate ? ` (${p.promoAffiliate})` : ''}
                        </p>
                      )}
                      {p.decision_reason && (
                        <p className="text-[11px] font-semibold text-rose-600">السبب: {p.decision_reason}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CollapsibleSection>

            {/* 7. Granular Permissions (non-admin only) */}
            {user.role !== 'admin' && (
              <CollapsibleSection
                title="صلاحيات المستخدم المخصصة"
                subtitle="اختر الأقسام والإجراءات المسموح بها لهذا المستخدم فقط (إضافة / تعديل / حذف / اعتماد)"
                icon={<ShieldCheck className="h-4 w-4" />}
                defaultOpen={false}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      loading={updatePerms.isPending}
                      onClick={async () => {
                        await updatePerms.mutateAsync({
                          id: user.id,
                          permissions: permDraft as Record<string, Record<string, boolean>>,
                        })
                        setPermSaved(true)
                        setTimeout(() => setPermSaved(false), 2500)
                      }}
                    >
                      {permSaved ? 'تم حفظ الصلاحيات ✓' : 'حفظ الصلاحيات'}
                    </Button>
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
              </CollapsibleSection>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
