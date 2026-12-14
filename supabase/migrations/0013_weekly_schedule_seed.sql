-- 0013_weekly_schedule_seed.sql
-- Seed the current weekly academy schedule from the owner's schedule sheet.
-- Day mapping: 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday.

insert into public.course_schedules (course_id, room_name, day_of_week, start_time, end_time, is_active)
select c.id, v.room_name, v.day_of_week, v.start_time::time, v.end_time::time, true
from (
  values
    -- Saturday (6)
    ('البرمجة للأطفال والناشئين (Scratch و Python)', 'معمل التكنولوجيا (برمجة 1 قديم)', 6, '09:00', '11:00'),
    ('التصميم الإبداعي: Photoshop و Canva + الذكاء الاصطناعي', 'معمل التكنولوجيا (تصميم)', 6, '15:00', '17:00'),
    -- Sunday (0)
    ('البرمجة للأطفال والناشئين (Scratch و Python)', 'معمل التكنولوجيا (برمجة جديد 1)', 0, '16:00', '18:00'),
    -- Monday (1)
    ('منهج البرمجة منصة كيريو (QUREO) — الثاني الثانوي (بكالوريا)', 'معمل التكنولوجيا (تانية بكالوريا أولاد)', 1, '14:00', '16:00'),
    ('البرمجة للأطفال والناشئين (Scratch و Python)', 'معمل التكنولوجيا (أساسيات برمجة 1)', 1, '16:00', '18:00'),
    -- Tuesday (2)
    ('البرمجة للأطفال والناشئين (Scratch و Python)', 'معمل التكنولوجيا (أساسيات برمجة 1)', 2, '17:00', '19:00'),
    -- Wednesday (3)
    ('أساسيات الحاسب و ICDL للناشئين', 'معمل التكنولوجيا (أساسيات كمبيوتر 1 جديد)', 3, '13:30', '15:30'),
    ('البرمجة للأطفال والناشئين (Scratch و Python)', 'معمل التكنولوجيا (برمجة 1 جديد)', 3, '16:00', '18:00'),
    -- Thursday (4)
    ('منهج البرمجة منصة كيريو (QUREO) — الثاني الثانوي (بكالوريا)', 'معمل التكنولوجيا (تانية بكالوريا أولاد)', 4, '15:00', '17:00'),
    -- Friday (5)
    ('أساسيات الحاسب و ICDL للناشئين', 'معمل التكنولوجيا (أساسيات كمبيوتر 1 جديد)', 5, '16:00', '18:00')
) as v(course_title, room_name, day_of_week, start_time, end_time)
join public.courses c on c.title_ar = v.course_title
where not exists (
  select 1
  from public.course_schedules existing
  where existing.day_of_week = v.day_of_week
    and existing.start_time = v.start_time::time
    and existing.end_time = v.end_time::time
);
