-- Migration 0048: Set 16:9 cover image for "اختبار التهيئة والاستعداد لكلية الحاسبات والمعلومات"
UPDATE public.exams
SET certificate_sample_path = '/exam-covers/cs-readiness.png'
WHERE title_ar LIKE '%الحاسبات والمعلومات%';
