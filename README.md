# أكاديمية EPT — المرحلة الأولى والثانية

نظام إدارة الأكاديمية (الدورات، المنحة الشاملة بالأقساط، المنتجات الرقمية، المدفوعات، ولوحة تحكم الإدارة).

## 1. إعداد البيئة وتشغيل المشروع محلياً (Demo)

1. انسخ ملف `.env.example` إلى `.env` وضع بيانات مشروع **Supabase**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (المفتاح العام Publishable/Anon فقط).
2. ثبّت الحزم وشغّل المشروع:
   ```bash
   npm install
   npm run dev
   ```
   ثم افتح الرابط الذي يظهر في الطرفية (غالباً `http://localhost:5173`).

## 2. تشغيل ملفات الترحيل (Migrations) بالترتيب

جميع تغييرات قاعدة البيانات موجودة في مجلد `supabase/migrations/`:
1. `0001_init.sql`: الجداول الأساسية، الفهارس، سياسات RLS، ومجلد `receipts`.
2. `0002_seed.sql`: الأقسام والدورات المبدئية وإعدادات التحويل.
3. `0003_phase2.sql`: المنحة الشاملة والأقساط، المنتجات الرقمية، الإعلانات، لوحة الشرف، الشركاء، الإيرادات، وبيانات المدرسة/الصف.
4. `0004_phase2_seed.sql`: إعدادات الموقع والمنحة الشاملة المبدئية.

لتشغيلها عبر Supabase CLI:
```bash
supabase link --project-ref <PROJECT_REF>
supabase db push
```
أو عبر نسخ محتوى كل ملف بالترتيب من `0001` إلى `0004` وتشغيله في **SQL Editor** داخل لوحة تحكم Supabase.

## 3. تحويل أول مستخدم إلى مدير (Admin)

1. أنشئ حساباً جديداً من صفحة التسجيل (`/signup`).
2. نفّذ الاستعلام التالي في **SQL Editor** في Supabase:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users where email = 'owner@example.com'
   );
   ```

## 4. كيف تضيف ميزة جديدة بالطريقة الصحيحة

1. **قاعدة البيانات أولاً**: أضف ملف SQL جديد مرقّم في `supabase/migrations/` (مثل `0005_...sql`) ولا تعدّل الملفات القديمة.
2. **تفعيل RLS**: فعّل `enable row level security` على كل جدول جديد واكتب سياسات لكل دور.
3. **تحديث الأنواع**: حدّث `src/types/db.ts` قبل كتابة الواجهة.
4. **فصل المنطق**: ضع استعلامات Supabase وReact Query في `src/features/<feature>/`، واجعل الصفحات للعرض فقط عبر `src/components/ui/`.
