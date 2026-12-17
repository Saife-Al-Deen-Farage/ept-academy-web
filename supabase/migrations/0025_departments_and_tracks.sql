-- Allow admin to manage departments (add/rename/hide/delete) and organize courses into sub-tracks and grades

alter table public.departments
  drop constraint if exists departments_slug_check,
  add column if not exists is_active boolean not null default true;

alter table public.courses
  add column if not exists track_ar text not null default '',
  add column if not exists grade_tag text not null default '';

-- Backfill existing courses into clean tracks/grades
update public.courses
set track_ar = 'طلاب البكالوريا (منهج QUREO)',
    grade_tag = 'الصف الأول الثانوي'
where title_ar like '%الأول الثانوي%' and track_ar = '';

update public.courses
set track_ar = 'طلاب البكالوريا (منهج QUREO)',
    grade_tag = 'الصف الثاني الثانوي'
where title_ar like '%الثاني الثانوي%' and track_ar = '';

update public.courses
set track_ar = 'البرمجة والويب والروبوتات'
where (title_ar like '%البرمجة%' or title_ar like '%الويب%' or title_ar like '%أردوينو%')
  and track_ar = '';

update public.courses
set track_ar = 'التصميم الإبداعي والذكاء الاصطناعي'
where title_ar like '%التصميم%' and track_ar = '';

update public.courses
set track_ar = 'أساسيات الحاسب و ICDL'
where title_ar like '%الحاسب%' and track_ar = '';

-- Admin RLS for departments (insert, update, delete) and courses (delete)
drop policy if exists "departments_select_all" on public.departments;
create policy "departments_select_active_or_staff"
  on public.departments for select
  using (is_active = true or public.is_instructor_or_admin());

drop policy if exists "departments_insert_admin" on public.departments;
create policy "departments_insert_admin"
  on public.departments for insert
  with check (public.is_admin());

drop policy if exists "departments_update_admin" on public.departments;
create policy "departments_update_admin"
  on public.departments for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "departments_delete_admin" on public.departments;
create policy "departments_delete_admin"
  on public.departments for delete
  using (public.is_admin());

drop policy if exists "courses_delete_admin" on public.courses;
create policy "courses_delete_admin"
  on public.courses for delete
  using (public.is_admin());

notify pgrst, 'reload schema';
