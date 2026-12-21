-- 0037_exam_cert_auto_issue.sql
-- Allow admin to choose per exam whether free certificates issue automatically or require admin approval first
alter table public.exams
  add column if not exists cert_auto_issue boolean not null default true;

notify pgrst, 'reload schema';
