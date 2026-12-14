import { useEffect, useState } from 'react'

function calcRemaining(endsAt: string) {
  const diff = Math.max(0, new Date(endsAt).getTime() - Date.now())
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  const minutes = Math.floor((diff % 3_600_000) / 60_000)
  const seconds = Math.floor((diff % 60_000) / 1000)
  return { diff, days, hours, minutes, seconds }
}

export function Countdown({ endsAt }: { endsAt: string }) {
  const [time, setTime] = useState(() => calcRemaining(endsAt))

  useEffect(() => {
    setTime(calcRemaining(endsAt))
    const timer = setInterval(() => setTime(calcRemaining(endsAt)), 1000)
    return () => clearInterval(timer)
  }, [endsAt])

  if (time.diff <= 0) {
    return <span className="text-xs font-semibold text-rose-600">انتهى العرض</span>
  }

  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-bold text-gold-300 tabular-nums" dir="ltr">
      {time.days > 0 && <span>{time.days}d</span>}
      <span>
        {pad(time.hours)}:{pad(time.minutes)}:{pad(time.seconds)}
      </span>
    </span>
  )
}
