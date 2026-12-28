import { lazy, Suspense, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { hasSectionAccess, type PermissionSection } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/useAuth'
import { HomePage } from '@/pages/HomePage'
import type { UserRole } from '@/types/db'

const CoursesPage = lazy(() => import('@/pages/CoursesPage').then((m) => ({ default: m.CoursesPage })))
const ScholarshipPage = lazy(() => import('@/pages/ScholarshipPage').then((m) => ({ default: m.ScholarshipPage })))
const SignInPage = lazy(() => import('@/pages/SignInPage').then((m) => ({ default: m.SignInPage })))
const SignUpPage = lazy(() => import('@/pages/SignUpPage').then((m) => ({ default: m.SignUpPage })))
const CourseDetailPage = lazy(() => import('@/pages/CourseDetailPage').then((m) => ({ default: m.CourseDetailPage })))
const ProductsPage = lazy(() => import('@/pages/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const PrivacyPage = lazy(() => import('@/pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))
const ExamsAndCertsPage = lazy(() => import('@/pages/ExamsAndCertsPage').then((m) => ({ default: m.ExamsAndCertsPage })))
const VerifyCertificatePage = lazy(() => import('@/pages/VerifyCertificatePage').then((m) => ({ default: m.VerifyCertificatePage })))
const LeaderboardPage = lazy(() => import('@/pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })))
const LiveRoomsPage = lazy(() => import('@/pages/LiveRoomsPage').then((m) => ({ default: m.LiveRoomsPage })))
const InstructorApplyPage = lazy(() => import('@/pages/InstructorApplyPage').then((m) => ({ default: m.InstructorApplyPage })))
const UpperVibeEventPage = lazy(() => import('@/pages/UpperVibeEventPage').then((m) => ({ default: m.UpperVibeEventPage })))
const NewValleyEventPage = lazy(() => import('@/pages/NewValleyEventPage').then((m) => ({ default: m.NewValleyEventPage })))
const KidsCodingLandingPage = lazy(() => import('@/pages/KidsCodingLandingPage').then((m) => ({ default: m.KidsCodingLandingPage })))
const StudentCoursesPage = lazy(() => import('@/pages/StudentCoursesPage').then((m) => ({ default: m.StudentCoursesPage })))
const StudentScholarshipPage = lazy(() => import('@/pages/StudentScholarshipPage').then((m) => ({ default: m.StudentScholarshipPage })))
const StudentPaymentsPage = lazy(() => import('@/pages/StudentPaymentsPage').then((m) => ({ default: m.StudentPaymentsPage })))
const StudentOrdersPage = lazy(() => import('@/pages/StudentOrdersPage').then((m) => ({ default: m.StudentOrdersPage })))
const SubmitPaymentPage = lazy(() => import('@/pages/SubmitPaymentPage').then((m) => ({ default: m.SubmitPaymentPage })))
const StudentProfilePage = lazy(() => import('@/pages/StudentProfilePage').then((m) => ({ default: m.StudentProfilePage })))
const AdminDashboardPage = lazy(() => import('@/pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const AdminEnrollmentsPage = lazy(() => import('@/pages/AdminEnrollmentsPage').then((m) => ({ default: m.AdminEnrollmentsPage })))
const AdminPaymentsPage = lazy(() => import('@/pages/AdminPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage })))
const AdminScholarshipPage = lazy(() => import('@/pages/AdminScholarshipPage').then((m) => ({ default: m.AdminScholarshipPage })))
const AdminProductsPage = lazy(() => import('@/pages/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })))
const AdminContentPage = lazy(() => import('@/pages/AdminContentPage').then((m) => ({ default: m.AdminContentPage })))
const AdminPromoAndNoticesPage = lazy(() => import('@/pages/AdminPromoAndNoticesPage').then((m) => ({ default: m.AdminPromoAndNoticesPage })))
const AdminCommunityPage = lazy(() => import('@/pages/AdminCommunityPage').then((m) => ({ default: m.AdminCommunityPage })))
const AdminExamsCertsPage = lazy(() => import('@/pages/AdminExamsCertsPage').then((m) => ({ default: m.AdminExamsCertsPage })))
const AdminCoursesPage = lazy(() => import('@/pages/AdminCoursesPage').then((m) => ({ default: m.AdminCoursesPage })))
const AdminSchedulePage = lazy(() => import('@/pages/AdminSchedulePage').then((m) => ({ default: m.AdminSchedulePage })))
const AdminSettingsPage = lazy(() => import('@/pages/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })))
const AdminInboxPage = lazy(() => import('@/pages/AdminInboxPage').then((m) => ({ default: m.AdminInboxPage })))
const PresentationViewerPage = lazy(() => import('@/pages/PresentationViewerPage').then((m) => ({ default: m.PresentationViewerPage })))
const AdminPresentationsPage = lazy(() => import('@/pages/AdminPresentationsPage').then((m) => ({ default: m.AdminPresentationsPage })))

function PageLoadingFallback() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-12" aria-busy="true" aria-label="جاري تحميل الصفحة">
      <div className="flex items-center justify-center gap-3">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
        <span className="text-sm font-semibold text-navy-600">جاري تحميل الصفحة...</span>
      </div>
      <div className="h-44 animate-pulse rounded-3xl border border-navy-100 bg-white/75" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-32 animate-pulse rounded-2xl border border-navy-100 bg-white/75" />
        <div className="h-32 animate-pulse rounded-2xl border border-navy-100 bg-white/75" />
        <div className="h-32 animate-pulse rounded-2xl border border-navy-100 bg-white/75" />
      </div>
    </div>
  )
}

function RequireAuth({
  children,
  roles,
  section,
}: {
  children: ReactNode
  roles?: UserRole[]
  section?: PermissionSection
}) {
  const { user, profile, isLoading } = useAuth()

  if (isLoading) return <p className="text-sm text-navy-500">جاري التحقق من الجلسة...</p>
  if (!user) return <Navigate to="/signin" replace />
  if (roles) {
    if (!profile) return <Navigate to="/" replace />
    const roleAllowed = roles.includes(profile.role)
    const permAllowed = section ? hasSectionAccess(profile, section) : false
    if (!roleAllowed && !permAllowed) return <Navigate to="/" replace />
  }
  return <>{children}</>
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Suspense fallback={<PageLoadingFallback />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/courses/:id" element={<CourseDetailPage />} />
              <Route path="/scholarship" element={<ScholarshipPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/certificates" element={<ExamsAndCertsPage />} />
              <Route path="/verify/:code" element={<VerifyCertificatePage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/rooms" element={<LiveRoomsPage />} />
              <Route path="/presentations" element={<PresentationViewerPage />} />
              <Route path="/presentations/:slug" element={<PresentationViewerPage />} />
              <Route path="/upper-vibe" element={<UpperVibeEventPage />} />
              <Route path="/new-valley" element={<NewValleyEventPage />} />
              <Route path="/kids-coding" element={<KidsCodingLandingPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/signin" element={<SignInPage />} />
              <Route path="/signup" element={<SignUpPage />} />

              <Route path="/instructor/apply" element={<RequireAuth><InstructorApplyPage /></RequireAuth>} />
              <Route path="/student/courses" element={<RequireAuth><StudentCoursesPage /></RequireAuth>} />
              <Route path="/student/scholarship" element={<RequireAuth><StudentScholarshipPage /></RequireAuth>} />
              <Route path="/student/payments" element={<RequireAuth><StudentPaymentsPage /></RequireAuth>} />
              <Route path="/student/orders" element={<RequireAuth><StudentOrdersPage /></RequireAuth>} />
              <Route path="/student/pay" element={<RequireAuth><SubmitPaymentPage /></RequireAuth>} />
              <Route path="/student/profile" element={<RequireAuth><StudentProfilePage /></RequireAuth>} />

              <Route path="/admin" element={<RequireAuth roles={['admin']}><AdminDashboardPage /></RequireAuth>} />
              <Route path="/admin/enrollments" element={<RequireAuth roles={['admin']}><AdminEnrollmentsPage /></RequireAuth>} />
              <Route path="/admin/payments" element={<RequireAuth roles={['admin']}><AdminPaymentsPage /></RequireAuth>} />
              <Route path="/admin/scholarship" element={<RequireAuth roles={['admin']}><AdminScholarshipPage /></RequireAuth>} />
              <Route path="/admin/products" element={<RequireAuth roles={['admin']} section="products"><AdminProductsPage /></RequireAuth>} />
              <Route path="/admin/content" element={<RequireAuth roles={['admin']}><AdminContentPage /></RequireAuth>} />
              <Route path="/admin/promo" element={<RequireAuth roles={['admin', 'instructor']} section="notices"><AdminPromoAndNoticesPage /></RequireAuth>} />
              <Route path="/admin/community" element={<RequireAuth roles={['admin']} section="rooms"><AdminCommunityPage /></RequireAuth>} />
              <Route path="/admin/exams" element={<RequireAuth roles={['admin', 'instructor']} section="exams"><AdminExamsCertsPage /></RequireAuth>} />
              <Route path="/admin/schedule" element={<RequireAuth roles={['admin']} section="schedule"><AdminSchedulePage /></RequireAuth>} />
              <Route path="/admin/settings" element={<RequireAuth roles={['admin']}><AdminSettingsPage /></RequireAuth>} />
              <Route path="/admin/inbox" element={<RequireAuth roles={['admin']} section="inbox"><AdminInboxPage /></RequireAuth>} />
              <Route path="/admin/courses" element={<RequireAuth roles={['admin', 'instructor']} section="courses"><AdminCoursesPage /></RequireAuth>} />
              <Route path="/admin/presentations" element={<RequireAuth roles={['admin']}><AdminPresentationsPage /></RequireAuth>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
  )
}
