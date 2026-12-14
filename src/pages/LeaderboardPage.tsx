import { useState } from 'react'
import { Crown, Sparkles, Trophy } from 'lucide-react'
import { GoldBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useAwardPointsAdmin, useLeaderboard, useWheelPrizes } from '@/features/community/useCommunity'
import { useAllProfiles } from '@/features/profile/useProfile'

export function LeaderboardPage() {
  const { isAdmin } = useAuth()
  const { data: leaders = [], isLoading } = useLeaderboard()
  const { data: prizes = [] } = useWheelPrizes()
  const { data: profiles = [] } = useAllProfiles()
  const awardPoints = useAwardPointsAdmin()

  const [pickedStudent, setPickedStudent] = useState('')
  const [spinResult, setSpinResult] = useState<{ name: string; prize: string; bonus: number } | null>(null)
  const [spinning, setSpinning] = useState(false)

  const students = profiles.filter((p) => p.role === 'student')

  async function spinWheel() {
    if (prizes.length === 0 || students.length === 0) return
    setSpinning(true)
    setSpinResult(null)
    const targetStudent =
      (pickedStudent ? students.find((s) => s.id === pickedStudent) : null) ??
      students[Math.floor(Math.random() * students.length)]
    const prize = prizes[Math.floor(Math.random() * prizes.length)]

    setTimeout(async () => {
      if (prize.points_bonus > 0) {
        await awardPoints.mutateAsync({
          studentId: targetStudent.id,
          points: prize.points_bonus,
          reason: `عجلة الحظ: ${prize.label_ar}`,
        })
      }
      setSpinResult({
        name: targetStudent.full_name || 'طالب بالأكاديمية',
        prize: prize.label_ar,
        bonus: prize.points_bonus,
      })
      setSpinning(false)
    }, 800)
  }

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

      {/* Admin Lucky Wheel */}
      {isAdmin && (
        <Card tone="navy" className="pattern-grid-dark space-y-4">
          <div className="flex items-center gap-2 text-gold-400">
            <Sparkles className="h-5 w-5" />
            <h2 className="text-lg font-bold">عجلة الحظ والمكافآت العشوائية (للأدمن)</h2>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
              <Select
                label="اختيار طالب (أو اتركه عشوائياً)"
                placeholder="اختيار طالب عشوائي..."
                value={pickedStudent}
                onChange={(e) => setPickedStudent(e.target.value)}
                options={students.map((s) => ({ value: s.id, label: s.full_name || s.id }))}
              />
            </div>
            <Button variant="gold" size="lg" loading={spinning} onClick={spinWheel}>
              لف عجلة الحظ 🎡
            </Button>
          </div>
          {spinResult && (
            <div className="rounded-xl bg-white/10 p-4 text-sm text-white">
              الفائز: <strong className="text-gold-300">{spinResult.name}</strong> — الجائزة:{' '}
              <strong className="text-gold-300">{spinResult.prize}</strong>
            </div>
          )}
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الترتيب...</p>
      ) : leaders.length === 0 ? (
        <EmptyState title="لا يوجد متنافسون بعد" />
      ) : (
        <div className="space-y-3">
          {leaders.map((entry, idx) => (
            <Card
              key={entry.id}
              className={`flex items-center justify-between gap-4 ${
                entry.is_gold
                  ? 'border-2 border-gold-400 bg-gradient-to-l from-gold-50 via-white to-gold-50/40'
                  : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    idx < 3 ? 'bg-gold-400 text-navy-950' : 'bg-navy-100 text-navy-700'
                  }`}
                >
                  {idx + 1}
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
          ))}
        </div>
      )}
    </div>
  )
}
