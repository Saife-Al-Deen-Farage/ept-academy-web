-- 0041_microsoft_exams_199_details.sql
-- Set 199 EGP subsidized intermediary fee & detailed Arabic descriptions for Microsoft Learn exams

update public.exams
set
  certificate_fee_egp = 199,
  description_ar = 'ماذا ستستفيد من هذا المسار؟
• إتقان أساسيات الذكاء الاصطناعي التوليدي، كتابة الأوامر الاحترافية (Prompt Engineering)، وتوظيف Microsoft Copilot في التعليم والدراسة والعمل.
• الحصول على الشهادة والشارة الرقمية من Microsoft Learn وإضافتها مباشرة لملفك المهني.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط) ضمن مبادرات وبروتوكولات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.'
where external_url = 'https://learn.microsoft.com/en-us/training/paths/ai-education/';

update public.exams
set
  certificate_fee_egp = 199,
  description_ar = 'ماذا ستستفيد من هذا المسار؟
• تعلم توظيف أدوات الذكاء الاصطناعي المجانية من مايكروسوفت في إعداد المحتوى، التقييم الذكي، ودعم الطلاب وتطوير مهارات المستقبل.
• الحصول على شهادة إتمام رسمية من Microsoft Learn تعزز سيرتك الذاتية.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط) ضمن مبادرات وبروتوكولات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.'
where external_url = 'https://learn.microsoft.com/en-us/training/paths/ai-powered-teaching-microsoft-education/';

update public.exams
set
  certificate_fee_egp = 199,
  description_ar = 'ماذا ستستفيد من هذا المسار؟
• التأهيل التأسيسي لإتقان منظومة Microsoft 365 التعليمية (Teams, OneNote, PowerPoint) وتبني أدوات التحول الرقمي، وهي خطوة أساسية للتأهل للقب MIE Expert.
• الحصول على شهادة وشارة رسمية من Microsoft Educator Academy.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط) ضمن مبادرات وبروتوكولات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.'
where external_url = 'https://learn.microsoft.com/en-us/training/paths/microsoft-educator-academy/';

update public.exams
set
  certificate_fee_egp = 199,
  description_ar = 'ماذا ستستفيد من هذا المسار؟
• بوابة الوصول المباشر لإنشاء حساب Microsoft Learn والاختيار من بين عشرات المسارات والشارات الرسمية المعتمدة من مايكروسوفت في التكنولوجيا والتعليم.
• توثيق إنجازاتك دولياً ومحلياً في ملفك التعليمي.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط) ضمن مبادرات وبروتوكولات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.'
where external_url = 'https://learn.microsoft.com/en-us/training/educator-center/';

notify pgrst, 'reload schema';
