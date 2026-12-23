-- Migration 0045: Assign 16:9 covers to scholarship_programs, all 7 scholarship_items, and all 15 exams.

-- 1. Scholarship Program (1/1)
UPDATE public.scholarship_programs
SET cover_path = '/scholarship-covers/comprehensive-scholarship.png'
WHERE id = '33301252-2042-4087-afaf-0dbb2930a7cc';

-- 2. Scholarship Items (7/7)
UPDATE public.scholarship_items SET image_path = '/course-covers/arduino-robotics.jpg'       WHERE id = 'ca9883ee-aaf4-44b9-8c81-6f86ff4b87b9';
UPDATE public.scholarship_items SET image_path = '/course-covers/icdl-juniors.jpg'           WHERE id = '11c25909-8969-47da-8e9e-a894327a3764';
UPDATE public.scholarship_items SET image_path = '/course-covers/kids-coding.jpg'            WHERE id = '5b8eb438-985a-4b99-9ff9-c77a7c2a49f3';
UPDATE public.scholarship_items SET image_path = '/course-covers/creative-design-ai.jpg'     WHERE id = '349fc550-fa95-44ee-af43-38bc334e9c99';
UPDATE public.scholarship_items SET image_path = '/course-covers/web-design-ai.png'          WHERE id = '05d6281d-4fe4-4263-9c7e-4efa5d133413';
UPDATE public.scholarship_items SET image_path = '/scholarship-covers/presentation-skills.png' WHERE id = '1a47011e-3790-401b-bba4-098e12752b96';
UPDATE public.scholarship_items SET image_path = '/scholarship-covers/problem-solving.png'     WHERE id = '68320c89-c665-4683-846d-7d4fb4e680b9';

-- 3. Exams & International Certifications (15/15)
UPDATE public.exams SET certificate_sample_path = '/exam-covers/design-ai-business.png'       WHERE id = 'f4f8c37f-c738-4b80-b55a-df9eb893b4c2';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/google-digital-marketing.png' WHERE id = 'ce608e9c-b0d4-4b2d-a29a-89327775f4b9';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/google-ads-search.png'        WHERE id = '54f85d83-cc8f-490c-8072-7345fdb286c3';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/google-analytics.png'         WHERE id = 'e7eee81e-a912-444d-b86b-301672a44088';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/ms-educator-academy.png'      WHERE id = 'd8c55f1c-4315-4243-8ede-628184dd96c4';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/ms-ai-teaching.png'           WHERE id = '75fc8380-b555-4098-9bff-ac0b4e1b0a31';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/ms-educator-center.png'       WHERE id = 'c572a985-548f-4ea9-8179-856854006988';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/ms-ai-educators.png'          WHERE id = 'cbe2ac12-31d5-4160-be80-2633ba401975';
UPDATE public.exams SET certificate_sample_path = '/course-covers/icdl-juniors.jpg'           WHERE id IN ('2e1756b3-3c5c-45a5-b33e-028992710cd0', 'c99c1818-5da1-498b-aaa1-b70f98798453');
UPDATE public.exams SET certificate_sample_path = '/course-covers/workshop-ai.jpg'            WHERE id = 'b0920ef2-c6fb-4b72-bf3e-80644cb55149';
UPDATE public.exams SET certificate_sample_path = '/course-covers/workshop-business.jpg'      WHERE id = '469f6e48-134d-45b5-968a-eb657a208050';
UPDATE public.exams SET certificate_sample_path = '/course-covers/workshop-canva.jpg'         WHERE id = '47b5c084-b037-4e1b-be0a-61eede0d6bdb';
UPDATE public.exams SET certificate_sample_path = '/course-covers/creative-design-ai.jpg'     WHERE id = '10ef99d6-b71f-4d08-962f-403e6b05ff04';
UPDATE public.exams SET certificate_sample_path = '/exam-covers/event-attendance.png'         WHERE id = '0c62d4a3-d022-4213-b8b6-2c35df2c82d6';
