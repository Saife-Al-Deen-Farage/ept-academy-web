-- Migration 0044: Course discounts (compare_at_price_egp + discount_label_ar)
-- plus persuasive Arabic sales copy & 16:9 high-res covers for all 13 courses.

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS compare_at_price_egp numeric(10, 2) NULL,
  ADD COLUMN IF NOT EXISTS discount_label_ar text NOT NULL DEFAULT '';

-- 1. أساسيات الحاسب و ICDL للناشئين
UPDATE public.courses
SET
  description_ar = 'ابنِ أساسك الرقمي صح من الصفر: إتقان الويندوز، كتابة التقارير الاحترافية على Word، تحليل البيانات والجداول على Excel، وتصميم عروض PowerPoint جذابة للمدرسة والجامعة وسوق العمل — مع تطبيق عملي خطوة بخطوة وشهادة معتمدة بكود QR قابلة للإضافة على LinkedIn.',
  cover_path = '/course-covers/icdl-juniors.jpg',
  compare_at_price_egp = 1800.00,
  discount_label_ar = 'خصم خاص'
WHERE id = '87c68282-6125-426c-9467-e8fbfe301914';

-- 2. تأسيس اللغة الإنجليزية للمبتدئين
UPDATE public.courses
SET
  description_ar = 'تخلص من رهبة الإنجليزي للأبد: منهج تأسيسي عملي يبدأ معك من نطق الحروف وبناء الجمل السليمة حتى القراءة والفهم بثقة، بعيداً عن الحفظ التقليدي — مع متابعة مستمرة واختبار تقييمي وشهادة معتمدة توثق مستواك.',
  cover_path = '/course-covers/english-foundation.jpg'
WHERE id = '1a22cece-3361-4c35-abf5-ed0b1835e52e';

-- 3. البرمجة للأطفال والناشئين (Scratch و Python)
UPDATE public.courses
SET
  description_ar = 'حوّل وقت ابنك على الشاشة من مجرد اللعب إلى صناعة الألعاب والتطبيقات: يبدأ بفهم المنطق البرمجي عبر Scratch ثم ينتقل لكتابة كود Python حقيقي يبني به مشاريع تفاعلية تنمّي التفكير التحليلي، مع شهادة معتمدة باسمه.',
  cover_path = '/course-covers/kids-coding.jpg'
WHERE id = '94aa8e7d-6f46-401a-b1e3-aecb5f8579fe';

-- 4. المحادثة العملية والطلاقة
UPDATE public.courses
SET
  description_ar = 'تدرّب على الكلام بالإنجليزي في مواقف الحياة اليومية والعمل والمقابلات بثقة وطلاقة، مع تصحيح فوري للنطق وبناء حصيلة تعبيرات طبيعية تجعلك تتحدث بدون تردد — ومشروع تقييم صوتي يمنحك شهادة إتمام معتمدة.',
  cover_path = '/course-covers/practical-conversation.jpg'
WHERE id = '74c223cf-7f7c-4d97-93b6-b136c495c1a5';

-- 5. تأسيس الإنجليزية والصوتيات للأطفال
UPDATE public.courses
SET
  description_ar = 'اجعل طفلك يقرأ الإنجليزية بطلاقة وينطقها صح من صغره: تدريب ممتع على مخارج الحروف والصوتيات (Phonics) عبر الألعاب والأنشطة التفاعلية، ليقرأ الكلمات الجديدة بنفسه ويكتسب ثقة حقيقية منذ البداية.',
  cover_path = '/course-covers/phonics-kids.jpg'
WHERE id = '6d0439fb-63e5-4b78-a5ba-d6d0cc053268';

-- 6. تصميم الويب والذكاء الاصطناعي
UPDATE public.courses
SET
  description_ar = 'تعلّم كيف تصمم وتطلق موقع ويب متجاوب وعصري بسرعة مضاعفة: تدمج فيه أساسيات الواجهات والهيكلة مع أقوى أدوات الذكاء الاصطناعي لإنتاج مواقع حقيقية تصلح للعمل الحر أو مشاريعك الخاصة، مع شهادة معتمدة بكود تحقق QR.',
  cover_path = '/course-covers/web-design-ai.png'
WHERE id = '24d9c579-b58b-4d82-8a86-bb6db3e272a6';

-- 7. منهج البرمجة منصة كيريو (QUREO) — الأول الثانوي (بكالوريا)
UPDATE public.courses
SET
  description_ar = 'تفوّق في مادة البرمجة بالصف الأول الثانوي بفهم حقيقي لا مجرد حفظ: شرح مبسط وعملي لكل وحدات منهج QUREO مع حل التدريبات والنماذج والتطبيق المباشر على كتابة الأكواد، لتدخل الامتحان بثقة وتبني أساسك البرمجي مبكراً.',
  cover_path = '/course-covers/qureo-sec1.jpg'
WHERE id = 'd114f432-3e06-468c-a34f-dbe45d16bb46';

-- 8. منهج البرمجة منصة كيريو (QUREO) — الثاني الثانوي (بكالوريا)
UPDATE public.courses
SET
  description_ar = 'أتقن منهج البرمجة للصف الثاني الثانوي (QUREO) خطوة بخطوة: تغطية كاملة للمفاهيم المتقدمة، تحليل المشكلات البرمجية، وتدريبات تطبيقية تحاكي أسئلة الامتحان وتؤهلك للانتقال لمستوى احترافي في كتابة البرمجيات.',
  cover_path = '/course-covers/qureo-sec2.jpg'
WHERE id = 'e68f2a52-c4b2-4b6f-8362-e10f0acc0591';

-- 9. أردوينو والروبوتات (Arduino & Robotics)
UPDATE public.courses
SET
  description_ar = 'انتقل من الفكرة إلى روبوت يعمل بيدك: تتعلم برمجة لوحة Arduino، توصيل الحساسات والمحركات، وبناء أنظمة ذكية وتطبيقات إنترنت الأشياء عملياً داخل المعمل أو أونلاين — مع مشروع تخرج عملي وشهادة معتمدة موثقة بـ QR.',
  cover_path = '/course-covers/arduino-robotics.jpg',
  compare_at_price_egp = 1150.00,
  discount_label_ar = 'عرض لفترة محدودة'
WHERE id = 'bf7a4866-a276-4e7d-8ad3-6be3ba2b9a08';

-- 10. التصميم الإبداعي: Photoshop و Canva + الذكاء الاصطناعي
UPDATE public.courses
SET
  description_ar = 'اجمع بين قوة Photoshop وسرعة Canva وإبداع الذكاء الاصطناعي في مسار واحد: تصمم بوسترات سوشيال ميديا، هويات بصرية، وإعلانات احترافية تجذب العملاء وتفتح لك باب الدخل من العمل الحر — مع بورتفوليو جاهز وشهادة معتمدة.',
  cover_path = '/course-covers/creative-design-ai.jpg'
WHERE id = '15021de3-0a7c-4979-aeed-83c36152ff03';

-- 11. ورشة التصميم على Canva والجرافيك ديزاين
UPDATE public.courses
SET
  description_ar = 'في 3 سيشنز عملية مكثفة، تخرج وأنت قادر على تصميم بوستات وإعلانات وعروض احترافية على Canva كالمحترفين، مع أسرار التنسيق والألوان والخطوط — شاملة شهادة معتمدة بكود QR ورابط LinkedIn وحساب Canva Pro لدعم شغلك.',
  cover_path = '/course-covers/workshop-canva.jpg',
  compare_at_price_egp = 500.00,
  discount_label_ar = 'خصم 50% بكود UPPERVIBE'
WHERE id = '931169e8-17af-4f27-9f31-834d878673b3';

-- 12. ورشة استخدام أدوات الذكاء الاصطناعي
UPDATE public.courses
SET
  description_ar = 'تعلّم كيف تستخدم أدوات الذكاء الاصطناعي كمساعد شخصي ينجز لك البحث، كتابة المحتوى، تلخيص المحاضرات، وتوليد الصور والأفكار في دقائق — تطبيق عملي مباشر يضاعف إنتاجيتك في الدراسة والعمل، مع شهادة معتمدة موثقة بـ QR.',
  cover_path = '/course-covers/workshop-ai.jpg',
  compare_at_price_egp = 500.00,
  discount_label_ar = 'خصم 50% بكود UPPERVIBE'
WHERE id = '74f67e10-ab3d-460d-801c-a6fc7be3a77d';

-- 13. ورشة البيزنس والمنتجات الرقمية
UPDATE public.courses
SET
  description_ar = 'ابدأ مشروعك الرقمي بأقل تكلفة: كيف تختار منتجاً رقمياً مطلوباً (قوالب، كتب، خدمات، اشتراكات)، تسعّره صح، وتسوقه ليحقق لك دخلاً مستمراً أونلاين — خارطة طريق عملية من الفكرة حتى أول عملية بيع، مع شهادة معتمدة بـ QR.',
  cover_path = '/course-covers/workshop-business.jpg',
  compare_at_price_egp = 500.00,
  discount_label_ar = 'خصم 50% بكود UPPERVIBE'
WHERE id = '4c1b3d95-db8d-480c-a616-d694e23b4a8a';
