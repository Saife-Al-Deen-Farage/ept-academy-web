import { Card } from '@/components/ui/Card'
import { useSiteSettings } from '@/features/settings/useSettings'

export function PrivacyPage() {
  const { data: site } = useSiteSettings()
  const officialEmail = site?.email?.trim() || 'info@eptacademy.site'

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">سياسة الخصوصية وشروط الاستخدام | Privacy Policy</h1>

      <Card className="space-y-5 text-sm leading-relaxed text-navy-800">
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">1. البيانات التي نجمعها (Data Collection)</h2>
          <p>
            تجمع أكاديمية EPT (English Plus Technology) البيانات الأساسية اللازمة لإنشاء حسابك وتقديم الخدمات
            التعليمية وإصدار الشهادات المعتمدة، وتشمل: الاسم الكامل، البريد الإلكتروني، رقم الهاتف، المرحلة
            الدراسية، وسجل الاختبارات والدورات.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">2. بيانات تسجيل الدخول عبر Google (Google OAuth Data Usage)</h2>
          <p>
            عند اختيار التسجيل أو تسجيل الدخول عبر Google، نطلب فقط صلاحيات الهوية الأساسية (الاسم، البريد
            الإلكتروني، وصورة الحساب عبر <code>openid</code>, <code>email</code>, <code>profile</code>) لإنشاء
            حسابك تلقائياً وتسهيل دخولك، وطباعة اسمك الصحيح على الشهادات. لا نصل إلى رسائل Gmail أو ملفات Google
            Drive الخاصة بك، ولا نبيع بياناتك أو نشاركها مع أي جهات إعلانية أو أطراف ثالثة.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">3. حفظ البيانات والأمان (Data Storage &amp; Security)</h2>
          <p>
            يتم حفظ جميع البيانات في قواعد بيانات مشفرة (Supabase PostgreSQL) محمية بسياسات أمان الصفوف (RLS)
            واتصال HTTPS مشفر بالكامل. لا تظهر أرقام الهواتف أو الإيميلات للعامة.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">4. الاحتفاظ بالبيانات وحذف الحساب (Data Retention &amp; Deletion)</h2>
          <p>
            نحتفظ ببياناتك طوال فترة استخدامك للمنصة وللتحقق من صحة الشهادات الصادرة برمز QR. يمكنك في أي وقت طلب
            تعديل بياناتك أو حذف حسابك نهائياً عبر التواصل معنا على{' '}
            <a href={`mailto:${officialEmail}`} className="font-bold text-navy-950 underline" dir="ltr">
              {officialEmail}
            </a>{' '}
            أو واتساب <span dir="ltr">+201003164911</span>.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">5. الرسوم والمدفوعات وشروط الاستخدام</h2>
          <p>
            تتم مراجعة جميع إيصالات التحويل يدوياً من قِبل الإدارة قبل تفعيل الدورة أو القسط أو المنتج الرقمي.
            يتحمل المستخدم مسؤولية صحة بياناته والالتزام بالآداب العامة، وفي حال كان المتقدم دون السن القانوني يتم
            التسجيل بموافقة ومتابعة ولي الأمر.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">6. سياسة تعدد الحسابات والشفافية (Fair Use &amp; Account Limit)</h2>
          <p>
            حرصاً على شفافية الأعداد الحقيقية للمستخدمين وضمان وصول الخدمات والمنح والنقاط لمستحقيها، يُسمح بحساب
            واحد فقط (بريد إلكتروني واحد) من نفس الجهاز أو الهاتف. في حال تسجيل الدخول أو إنشاء أكثر من حساب من نفس
            الجهاز، تحتفظ الإدارة بحق مراجعة وحذف الحساب الزائد أو المكرر دورياً، مع الحفاظ الكامل على الحساب الأساسي
            للمستخدم ودوراته وشهاداته المعتمدة.
          </p>
        </section>
      </Card>

      <Card className="space-y-4 text-sm leading-relaxed text-navy-800" dir="ltr">
        <h2 className="text-lg font-bold text-navy-950">Privacy Policy — EPT Academy (eptacademy.site)</h2>
        <p className="text-xs text-navy-500">Last Updated: December 2026</p>

        <section className="space-y-1">
          <h3 className="font-bold text-navy-950">1. Information We Collect</h3>
          <p>
            EPT Academy collects information you provide directly when creating an account, enrolling in courses,
            applying for scholarships, or requesting certificates: full name, email address, phone number, optional
            profile photo, and academic/course progress.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="font-bold text-navy-950">2. Google OAuth &amp; User Data</h3>
          <p>
            When you sign in with Google, EPT Academy requests only basic profile scopes (<code>openid</code>,{' '}
            <code>email</code>, <code>profile</code>) to authenticate your account, personalize your student
            dashboard, and display your verified name on issued certificates. We do not access private Google Drive
            files, Gmail messages, or contacts. EPT Academy&apos;s use of information received from Google APIs adheres
            to the Google API Services User Data Policy, including the Limited Use requirements.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="font-bold text-navy-950">3. How We Use &amp; Share Data</h3>
          <p>
            Your data is used strictly to operate EPT Academy educational services, verify payment receipts, issue
            QR-verified certificates, and provide student support. We never sell, rent, or trade your personal data
            with advertisers or third-party data brokers.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="font-bold text-navy-950">4. Data Security, Retention &amp; Deletion</h3>
          <p>
            All data is transmitted over HTTPS and stored in encrypted Supabase databases with Row-Level Security (RLS).
            You may request access, correction, or complete deletion of your account and personal data at any time by
            emailing{' '}
            <a href={`mailto:${officialEmail}`} className="font-bold text-navy-950 underline">
              {officialEmail}
            </a>{' '}
            or contacting support at +201003164911.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="font-bold text-navy-950">5. Fair Use &amp; Account Limit Policy</h3>
          <p>
            To keep user statistics authentic and ensure scholarships, points, and services reach genuine learners,
            only one account (one email address) is permitted per device/phone. If more than one account is
            registered or signed in from the same device, the duplicate or extra account may be reviewed and removed
            periodically while preserving the user&apos;s primary account, courses, and issued certificates.
          </p>
        </section>
      </Card>
    </div>
  )
}
