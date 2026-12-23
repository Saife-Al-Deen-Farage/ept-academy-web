-- Migration 0046: Add Kids Coding & AI Diploma (Comprehensive Scholarship) as a multi-tier product
-- with Monthly Single (350), Duo Same Device (500), and Annual (700) plans.

INSERT INTO public.products (
  title_ar,
  description_ar,
  price_egp,
  compare_at_price_egp,
  delivery_note_ar,
  cover_path,
  is_published,
  is_featured,
  sort_order,
  target_audience,
  approval_status,
  tiers
)
SELECT
  'دبلومة البرمجة والذكاء الاصطناعي للأطفال (المنحة الشاملة)',
  'علّم ابنك البرمجة والذكاء الاصطناعي من الصفر (من 6 إلى 17 سنة): بناء العقلية التحليلية وحل المشكلات عبر مسار متكامل يشمل ICDL، Scratch، Python، تصميم الويب، الروبوتات، والذكاء الاصطناعي. نظام الدراسة: محاضرتان في الأسبوع، مدة المحاضرة ساعتان (الساعة الأولى شرح عملي + الساعة الثانية تطبيق وبناء مشاريع بيد الطالب)، مع شهادة معتمدة بكود QR.',
  350.00,
  700.00,
  'بعد تأكيد الدفع، يتم التواصل مع ولي الأمر فوراً لتحديد مواعيد المحاضرتين الأسبوعيتين وإدخال الطالب في غرفة الدبلومة.',
  '/course-covers/kids-coding.jpg',
  true,
  true,
  2,
  'all',
  'approved',
  '[
    {"label": "الاشتراك الشهري — طفل واحد (محاضرتان أسبوعياً × ساعتان)", "price_egp": 350},
    {"label": "عرض الصديقين — 2 صحاب على نفس الجهاز (شهري)", "price_egp": 500},
    {"label": "الاشتراك السنوي الشامل (الدبلومة الشاملة طوال العام)", "price_egp": 700}
  ]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM public.products
  WHERE title_ar = 'دبلومة البرمجة والذكاء الاصطناعي للأطفال (المنحة الشاملة)'
);
