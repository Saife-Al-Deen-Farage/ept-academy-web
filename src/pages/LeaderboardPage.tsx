import { Crown, Sparkles, Trophy } from 'lucide-react'
import { InstallAppButton } from '@/components/InstallAppButton'
import { GoldBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/features/auth/useAuth'
import { useLeaderboard } from '@/features/community/useCommunity'

export function LeaderboardPage() {
  const { profile } = useAuth()
  const { data: leaders = [], isLoading } = useLeaderboard()

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Trophy className="h-6 w-6 text-gold-600" />
          <h1 className="text-2xl font-bold text-navy-900">دوري النقاط ولائحة المتصدرين</h1>
        </div>
        <p className="text-sm text-navy-600">
          اجمع النقاط من الاختبارات والفوازير ودعوة الأصدقاء! أصحاب العضوية الذهبية (المنحة الشاملة) يظهرون بالشارة الذهبية.
        </p>
      </div>

      {/* Cloud AI Giveaway Winning Chance Card */}
      {(() => {
        const myPoints = profile?.points ?? 0
        const totalPoints = leaders.reduce((sum, l) => sum + (l.points || 0), 0)
        const chancePct =
          totalPoints > 0 && myPoints > 0 ? Math.max(0.5, (myPoints / totalPoints) * 100).toFixed(1) : '0.0'
        return (
          <Card className="border-2 border-gold-400 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 text-white">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-gold-500/20 px-3 py-1 text-xs font-bold text-gold-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  السحب المباشر على حساب Cloud AI / ChatGPT Plus
                </div>
                <h2 className="text-lg font-extrabold text-white">
                  نقاطك الحالية:{' '}
                  <span className="text-gold-400">{myPoints} نقطة</span>
                  {profile && (
                    <span className="mr-2 text-sm font-bold text-emerald-300">
                      (فرصة فوزك في السحب: {chancePct}%)
                    </span>
                  )}
                </h2>
                <p className="text-xs leading-relaxed text-navy-200">
                  كل نقطة إضافية تقرّبك أكثر من الفوز في السحب المباشر على حساب Cloud AI! حمّل التطبيق من Google Play وارفع صورة التثبيت لتحصل على{' '}
                  <strong className="text-gold-300">+50 نقطة فورية</strong> بعد مراجعة الإدارة.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <InstallAppButton variant="gold" size="sm" label="حمّل التطبيق (+50 نقطة)" />
              </div>
            </div>
          </Card>
        )
      })()}

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الترتيب...</p>
      ) : leaders.length === 0 ? (
        <EmptyState title="لا يوجد متنافسون بعد" />
      ) : (
        <div className="space-y-3">
          {leaders.map((entry, idx) => {
            const rankBadge =
              idx === 0
                ? { icon: '👑', style: 'bg-gradient-to-br from-amber-300 to-gold-500 text-navy-950 ring-2 ring-gold-300 shadow-md' }
                : idx === 1
                  ? { icon: '⚔️', style: 'bg-gradient-to-br from-slate-200 to-slate-400 text-navy-950 ring-2 ring-slate-300' }
                  : idx === 2
                    ? { icon: '🔥', style: 'bg-gradient-to-br from-amber-600 to-orange-800 text-white ring-2 ring-amber-400' }
                    : { icon: '⭐', style: 'bg-navy-100 text-navy-700' }

            return (
              <Card
                key={entry.id}
                className={`flex items-center justify-between gap-4 ${
                  idx === 0
                    ? 'border-2 border-gold-400 bg-gradient-to-l from-gold-50 via-white to-gold-50/40 shadow-md'
                    : entry.is_gold
                      ? 'border border-gold-300'
                      : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center gap-0.5 rounded-full text-xs font-extrabold ${rankBadge.style}`}
                    title={`المركز ${idx + 1}`}
                  >
                    <span>{rankBadge.icon}</span>
                    <span>{idx + 1}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-navy-950 truncate">{entry.full_name || 'طالب'}</p>
                      {entry.is_gold && <GoldBadge compact />}
                    </div>
                    {entry.is_gold && (
                      <p className="flex items-center gap-1 text-[11px] font-semibold text-gold-700">
                        <Crown className="h-3 w-3" />
                        طالب المنحة الشاملة
                      </p>
                    )}
                  </div>
                </div>
                <span className="rounded-xl bg-navy-900 px-3 py-1.5 text-sm font-bold text-gold-300 shrink-0 tabular-nums">
                  {entry.points} نقطة
                </span>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
