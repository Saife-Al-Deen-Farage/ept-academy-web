import type { ReactNode } from 'react'
import { publicMediaUrl } from '@/lib/storage'
import { safeUrl } from '@/lib/utils'
import type { Partner } from '@/types/db'

export interface AccreditationItem {
  id: string
  nameAr: string
  nameEn: string
  subtitle: string
  kind: 'accreditation' | 'partner'
  badgeLabel: string
  logo: ReactNode
  url?: string | null
  isFromDb?: boolean
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export const CURATED_ACCREDITATIONS: AccreditationItem[] = [
  // Official Accreditations
  {
    id: 'curated-google',
    nameAr: 'جوجل',
    nameEn: 'Google Skillshop',
    subtitle: 'شهادات واعتمادات جوجل الدولية',
    kind: 'accreditation',
    badgeLabel: 'اعتماد رسمي',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
    ),
  },
  {
    id: 'curated-microsoft',
    nameAr: 'مايكروسوفت',
    nameEn: 'Microsoft Learn',
    subtitle: 'شهادات وبرامج Microsoft Learn',
    kind: 'accreditation',
    badgeLabel: 'اعتماد رسمي',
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
    id: 'curated-coursera',
    nameAr: 'كورسيرا',
    nameEn: 'Coursera',
    subtitle: 'مسارات التعلم العالمي المعتمدة',
    kind: 'accreditation',
    badgeLabel: 'اعتماد رسمي',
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
    id: 'curated-amazon',
    nameAr: 'أمازون',
    nameEn: 'Amazon',
    subtitle: 'الحوسبة السحابية والتجارة العالمية',
    kind: 'accreditation',
    badgeLabel: 'اعتماد رسمي',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <text
          x="12"
          y="13.5"
          textAnchor="middle"
          fill="#111827"
          fontSize="12"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          a
        </text>
        <path
          d="M4 17c4.5 3.1 11.5 3.1 16 0"
          stroke="#FF9900"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M18.3 15.2l2.1 1.3-.9 2.2"
          stroke="#FF9900"
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },

  // Cooperation Protocols, Career & Freelance Platforms
  {
    id: 'curated-upper-vibe',
    nameAr: 'Upper Vibe',
    nameEn: 'Upper Vibe',
    subtitle: 'بروتوكول تعاون وفعاليات تقنية',
    kind: 'partner',
    badgeLabel: 'بروتوكول تعاون',
    url: '/upper-vibe',
    logo: (
      <img
        src="/partners/upper-vibe.jpg"
        alt="Upper Vibe"
        loading="lazy"
        decoding="async"
        className="h-9 w-9 rounded-lg object-contain"
      />
    ),
  },
  {
    id: 'curated-new-valley',
    nameAr: 'الوادي الجديد',
    nameEn: 'New Valley Event',
    subtitle: 'بروتوكول تعاون تدريبي لطلاب الوادي',
    kind: 'partner',
    badgeLabel: 'بروتوكول تعاون',
    url: '/new-valley',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#0B2C71" />
        <path d="M5 15.5Q9 11 12 13.5T19 10.5" stroke="#F6BC33" strokeWidth="2.1" fill="none" strokeLinecap="round" />
        <circle cx="15.5" cy="8" r="2.2" fill="#F6BC33" />
      </svg>
    ),
  },
  {
    id: 'curated-freelancer',
    nameAr: 'فري لانسر',
    nameEn: 'Freelancer',
    subtitle: 'منصة العمل الحر العالمية',
    kind: 'partner',
    badgeLabel: 'شريك مسار مهني',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14.1 3l2 3.1L22 5.4l-4.6 3.5-2.1-3.1z" fill="#29B2FE" />
        <path d="M2 5.2l5.7 1.3-1.4 3.4z" fill="#29B2FE" />
        <path d="M8.5 7l5.2 1.1-5.8 7.5 1.8-4.5z" fill="#0E90E2" />
        <path d="M7.9 15.6L11.5 21l2.8-6.4-2.1-4.8z" fill="#1F78D1" />
        <path d="M13.7 8.1l3.7.8-3.1 5.7z" fill="#0066B2" />
      </svg>
    ),
  },
  {
    id: 'curated-kafiil',
    nameAr: 'كفيل',
    nameEn: 'Kafiil',
    subtitle: 'منصة العمل الحر والخدمات العربية',
    kind: 'partner',
    badgeLabel: 'شريك مسار مهني',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="6" fill="#059669" />
        <path d="M8.5 6.5v11M15.5 6.5l-5.5 5.5 5.8 5.5" stroke="#FFFFFF" strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'curated-khamsat',
    nameAr: 'خمسات',
    nameEn: 'Khamsat',
    subtitle: 'منصة الخدمات المصغرة العربية',
    kind: 'partner',
    badgeLabel: 'شريك مسار مهني',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="6" fill="#1F2937" />
        <text
          x="12"
          y="16.5"
          textAnchor="middle"
          fill="#F59E0B"
          fontSize="13.5"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          5
        </text>
      </svg>
    ),
  },
  {
    id: 'curated-wuzzuf',
    nameAr: 'وظفني',
    nameEn: 'Wuzzuf / Career',
    subtitle: 'بوابة التوظيف وبناء المسار المهني',
    kind: 'partner',
    badgeLabel: 'شريك مسار مهني',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="6" fill="#0055D9" />
        <path d="M6.5 14.5l3.2 3 7.8-9" stroke="#FFFFFF" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'curated-linkedin',
    nameAr: 'لينكدإن',
    nameEn: 'LinkedIn',
    subtitle: 'توثيق الشهادات والشبكة المهنية',
    kind: 'partner',
    badgeLabel: 'منصة توثيق مهني',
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
    id: 'curated-canva',
    nameAr: 'كانفا',
    nameEn: 'Canva',
    subtitle: 'التصميم الإبداعي والتعليمي',
    kind: 'partner',
    badgeLabel: 'بروتوكول ومنصة',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#00C4CC" />
        <text x="12" y="15.5" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700" fontFamily="Georgia,serif">
          C
        </text>
      </svg>
    ),
  },
  {
    id: 'curated-shopify',
    nameAr: 'شوبيفاي',
    nameEn: 'Shopify',
    subtitle: 'التجارة الإلكترونية',
    kind: 'partner',
    badgeLabel: 'منصة أعمال',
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
    id: 'curated-etsy',
    nameAr: 'إتسي',
    nameEn: 'Etsy',
    subtitle: 'المتاجر والمنتجات الرقمية',
    kind: 'partner',
    badgeLabel: 'منصة أعمال',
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
    id: 'curated-uber',
    nameAr: 'أوبر',
    nameEn: 'Uber',
    subtitle: 'التقنية والخدمات الذكية',
    kind: 'partner',
    badgeLabel: 'شريك تقني',
    logo: (
      <svg className="h-7 w-7" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#111827" />
        <text x="12" y="14.5" textAnchor="middle" fill="#FFFFFF" fontSize="7" fontWeight="700" fontFamily="sans-serif">
          Uber
        </text>
      </svg>
    ),
  },
]

export function mergeAccreditations(dbPartners: Partner[]): AccreditationItem[] {
  const dbItems: AccreditationItem[] = dbPartners.map((p) => {
    const logoUrl = publicMediaUrl(p.logo_path)
    return {
      id: `db-${p.id}`,
      nameAr: p.name_ar,
      nameEn: p.name_ar,
      subtitle: p.description_ar || (p.kind === 'accreditation' ? 'جهة اعتماد رسمية' : 'بروتوكول تعاون رسمي'),
      kind: p.kind,
      badgeLabel: p.kind === 'accreditation' ? 'اعتماد رسمي' : 'بروتوكول تعاون',
      url: safeUrl(p.website_url),
      isFromDb: true,
      logo: logoUrl ? (
        <img
          src={logoUrl}
          alt={p.name_ar}
          loading="lazy"
          decoding="async"
          className="h-8 w-8 rounded-lg object-contain"
        />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-xs font-extrabold text-gold-400">
          {p.name_ar.slice(0, 2)}
        </span>
      ),
    }
  })

  const existingNames = new Set(dbItems.map((item) => normalizeName(item.nameAr)))

  const filteredCurated = CURATED_ACCREDITATIONS.filter((item) => {
    const ar = normalizeName(item.nameAr)
    const en = normalizeName(item.nameEn)
    return !existingNames.has(ar) && !existingNames.has(en)
  })

  return [...dbItems, ...filteredCurated]
}
