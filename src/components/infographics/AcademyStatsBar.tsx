import { BookOpen, Laptop, ShieldCheck, Users } from 'lucide-react'
import { motion } from 'framer-motion'
import { AnimatedCounter, StaggerContainer, StaggerItem } from '@/components/ui/Motion'

interface AcademyStatsBarProps {
  memberCount?: number | null
  memberLabel?: string
  coursesCount: number
  partnersCount: number
}

export function AcademyStatsBar({
  memberCount,
  memberLabel = 'طالب وعضو بالأكاديمية',
  coursesCount,
  partnersCount,
}: AcademyStatsBarProps) {
  const stats = [
    {
      id: 'members',
      icon: Users,
      value: memberCount && memberCount > 0 ? memberCount : 500,
      prefix: memberCount && memberCount > 0 ? '' : '+',
      suffix: '',
      label: memberLabel,
      hint: 'مجتمع تعليمي نشط ومتجدد',
      accent: 'from-gold-400 to-gold-500',
    },
    {
      id: 'courses',
      icon: BookOpen,
      value: Math.max(coursesCount, 10),
      prefix: coursesCount > 0 ? '' : '+',
      suffix: '',
      label: 'دورة ومسار تدريبي',
      hint: 'إنجليزية، برمجة، ذكاء اصطناعي وتصميم',
      accent: 'from-sky-400 to-navy-600',
    },
    {
      id: 'partners',
      icon: ShieldCheck,
      value: partnersCount,
      prefix: '+',
      suffix: '',
      label: 'جهة اعتماد وبروتوكول تعاون',
      hint: 'شهادات دولية ومنصات عمل حر وتوظيف',
      accent: 'from-emerald-400 to-emerald-600',
    },
    {
      id: 'practical',
      icon: Laptop,
      value: 100,
      prefix: '',
      suffix: '%',
      label: 'تطبيق عملي مباشر',
      hint: 'في معاملنا المجهزة وأونلاين بمجموعات صغيرة',
      accent: 'from-gold-300 to-navy-700',
    },
  ]

  return (
    <div className="space-y-2.5">
      <StaggerContainer className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" staggerDelay={0.07}>
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <StaggerItem key={stat.id}>
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-navy-100/90 bg-white p-4 shadow-soft transition-colors hover:border-gold-400/70 sm:p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-800 transition-colors group-hover:bg-gold-400 group-hover:text-navy-950">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold tracking-tight text-navy-950 sm:text-3xl">
                      <AnimatedCounter value={stat.value} prefix={stat.prefix} suffix={stat.suffix} />
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-navy-900 sm:text-sm">{stat.label}</p>
                    <p className="mt-1 text-[11px] leading-snug text-navy-500">{stat.hint}</p>
                  </div>
                </div>
                <div
                  className={`mt-4 h-1 w-full rounded-full bg-gradient-to-l ${stat.accent} opacity-75 transition-opacity group-hover:opacity-100`}
                />
              </motion.div>
            </StaggerItem>
          )
        })}
      </StaggerContainer>
      <div className="flex items-center justify-center gap-2 rounded-xl border border-navy-100 bg-navy-50/70 px-3.5 py-2 text-center text-[11px] font-semibold text-navy-700">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-gold-600" />
        <span>
          لضمان شفافية الأعداد الحقيقية ووصول الخدمات لمستحقيها: يُسمح بحساب واحد فقط لكل جهاز/هاتف، وتتم مراجعة وحذف
          الحسابات المكررة دورياً.
        </span>
      </div>
    </div>
  )
}
