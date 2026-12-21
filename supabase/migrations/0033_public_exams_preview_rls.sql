-- Allow unauthenticated visitors to preview published exams on /certificates
drop policy if exists "anyone_read_published_exams" on public.exams;
create policy "anyone_read_published_exams"
  on public.exams for select
  using (is_published = true or public.is_instructor_or_admin());

notify pgrst, 'reload schema';
