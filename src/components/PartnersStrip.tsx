import { motion } from 'framer-motion'
import { Handshake } from 'lucide-react'
import type { ReactNode } from 'react'

interface BrandItem {
  name: string
  subtitle: string
  color: string
  logo: ReactNode
}

const FEATURED_PARTNERS: BrandItem[] = [
  {
    name: 'Microsoft',
    subtitle: 'Technology & Office',
    color: '#00A4EF',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="9" height="9" fill="#F25022" />
        <rect x="13" y="2" width="9" height="9" fill="#7FBA00" />
        <rect x="2" y="13" width="9" height="9" fill="#00A4EF" />
        <rect x="13" y="13" width="9" height="9" fill="#FFB900" />
      </svg>
    ),
  },
  {
    name: 'Amazon',
    subtitle: 'Cloud & Global Commerce',
    color: '#FF9900',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <text x="12" y="13" textAnchor="middle" fill="#111827" fontSize="11" fontWeight="800" fontFamily="sans-serif">
          a
        </text>
        <path d="M4 16.5c4.5 3.2 11.5 3.2 16 0" stroke="#FF9900" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M18.5 15l2 1.2-.8 2.2" stroke="#FF9900" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'Coursera',
    subtitle: 'Global Learning',
    color: '#0056D2',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#0056D2" />
        <path
          d="M15.6 14.5a4.5 4.5 0 1 1 0-5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    name: 'Canva',
    subtitle: 'Creative Design',
    color: '#00C4CC',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#00C4CC" />
        <text x="12" y="15.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="Georgia,serif">
          C
        </text>
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    subtitle: 'Career Network',
    color: '#0A66C2',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2" />
        <text x="12" y="16" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="sans-serif">
          in
        </text>
      </svg>
    ),
  },
  {
    name: 'Shopify',
    subtitle: 'E-Commerce',
    color: '#95BF47',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 7l1.2-3h9.6L18 7v13H6V7z" fill="#95BF47" />
        <path d="M9.5 7a2.5 2.5 0 0 1 5 0" stroke="#1E293B" strokeWidth="1.6" fill="none" />
        <text x="12" y="16.5" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800" fontFamily="sans-serif">
          S
        </text>
      </svg>
    ),
  },
  {
    name: 'Etsy',
    subtitle: 'Digital & Craft Store',
    color: '#F1641E',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#F1641E" />
        <text x="12" y="16" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Georgia,serif">
          E
        </text>
      </svg>
    ),
  },
  {
    name: 'Uber',
    subtitle: 'Tech & Mobility',
    color: '#111827',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#111827" />
        <text x="12" y="15" textAnchor="middle" fill="#FFFFFF" fontSize="7.2" fontWeight="700" fontFamily="sans-serif">
          Uber
        </text>
      </svg>
    ),
  },
  {
    name: 'Upper Vibe',
    subtitle: 'Learn • Build • Achieve',
    color: '#0B2C71',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#0B2C71" />
        <path d="M7 15l5-7 5 7" stroke="#F6BC33" strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
]

export function PartnersStrip() {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-navy-100 bg-gradient-to-b from-white to-navy-50/60 p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Handshake className="h-5 w-5 text-gold-600" />
            <h2 className="text-xl font-bold text-navy-950 sm:text-2xl">شركاؤنا ومنصات التعاون والاعتماد</h2>
          </div>
          <p className="text-xs text-navy-600 sm:text-sm">
            نعمل وفق أحدث المعايير العالمية بالتكامل مع كبرى الشركات والمنصات التقنية والتعليمية.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
        {FEATURED_PARTNERS.map((brand, idx) => (
          <motion.div
            key={brand.name}
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.04, duration: 0.28 }}
            whileHover={{ y: -4, scale: 1.03 }}
            className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-navy-100 bg-white p-3.5 text-center shadow-2xs transition-all duration-200 hover:border-gold-400 hover:shadow-[0_12px_26px_-10px_rgba(246,188,51,0.4)]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50/70 transition-transform duration-200 group-hover:scale-110">
              {brand.logo}
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-tight text-navy-950" dir="ltr">
                {brand.name}
              </p>
              <p className="text-[10px] text-navy-400" dir="ltr">
                {brand.subtitle}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  )
}
