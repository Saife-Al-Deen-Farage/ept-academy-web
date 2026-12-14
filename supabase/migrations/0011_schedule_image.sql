-- 0011_schedule_image.sql
-- Allow attaching a representative image/icon (e.g. Scratch, Python, English) to each schedule item.

alter table public.course_schedules
  add column if not exists icon_path text;
