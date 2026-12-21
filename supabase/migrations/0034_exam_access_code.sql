-- Optional exam entry password/access code (set by admin and given to students at the end of Session 3)
alter table public.exams
  add column if not exists access_code text not null default '';

notify pgrst, 'reload schema';
