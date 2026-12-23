-- 0042_google_exams_199_details.sql
-- Set 199 EGP subsidized intermediary fee & detailed Arabic descriptions for Google international_prep exams

update public.exams
set
  certificate_fee_egp = 199,
  description_ar = 'ماذا ستستفيد من هذا المسار؟
• اكتساب المهارات العملية المعتمدة من Google في التقنية والمهارات الرقمية الحديثة، مع تأهيل كامل لدخول الاختبار الرسمي.
• توثيق اجتيازك وإبراز شهادتك في سيرتك الذاتية وملفك المهني.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط) ضمن مبادرات وبروتوكولات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.'
where exam_kind = 'international_prep'
  and (external_provider ilike '%google%' or title_ar ilike '%google%' or title_ar ilike '%جوجل%');

notify pgrst, 'reload schema';
