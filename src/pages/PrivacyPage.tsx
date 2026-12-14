import { Card } from '@/components/ui/Card'

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">سياسة الخصوصية وشروط الاستخدام</h1>

      <Card className="space-y-4 text-sm leading-relaxed text-navy-800">
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">1. القبول والأهلية</h2>
          <p>
            باستخدامك لمنصة أكاديمية EPT أو التسجيل فيها، فإنك تقر بموافقتك الكاملة على هذه الشروط، وبأن جميع
            البيانات المقدمة منك صحيحة ودقيقة. في حال كان المتقدم دون السن القانوني، يتم التسجيل بموافقة ومتابعة
            ولي الأمر.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">2. حماية البيانات والخصوصية</h2>
          <p>
            تلتزم الأكاديمية بحماية بيانات الطلاب الشخصية (الاسم، الهاتف، البريد الإلكتروني، والبيانات الدراسية)،
            ولا يتم عرض أرقام الهواتف أو البريد الإلكتروني للعامة أو في قوائم التكريم.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">3. الصور والمحتوى المرفوع</h2>
          <p>
            يتحمل المستخدم المسؤولية الكاملة عن أي صورة شخصية أو ملف أو إيصال يقوم برفعه على المنصة، ويُحظر تماماً
            رفع أي صور غير لائقة أو مخالفة للآداب العامة، وتحتفظ الإدارة بحق حذفها وإيقاف الحساب فوراً.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">4. الرسوم والمدفوعات</h2>
          <p>
            تتم مراجعة جميع إيصالات التحويل يدوياً من قِبل الإدارة قبل تفعيل الخدمة أو اعتماد القسط أو إرسال
            المنتج الرقمي. يلتزم المستخدم بالتأكد من صحة بيانات التحويل قبل الإرسال.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-navy-950">5. حدود المسؤولية</h2>
          <p>
            تبذل الأكاديمية أقصى جهد لتقديم المحتوى والخدمات التعليمية بأعلى جودة، ولا تتحمل مسؤولية أي أعطال
            خارجة عن إرادتها أو استخدام غير مصرح به لحساب الطالب نتيجة مشاركة بيانات الدخول مع الغير.
          </p>
        </section>
      </Card>
    </div>
  )
}
