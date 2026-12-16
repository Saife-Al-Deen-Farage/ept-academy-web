-- Require admin approval for all instructor rooms (free or paid) and allow admin delete

drop policy if exists "live_rooms_select_active_or_staff" on public.live_rooms;
create policy "live_rooms_select_active_or_staff"
  on public.live_rooms for select
  using (
    (is_active = true and price_status = 'approved')
    or auth.uid() = instructor_id
    or public.is_admin()
  );

drop policy if exists "live_rooms_delete_admin" on public.live_rooms;
create policy "live_rooms_delete_admin"
  on public.live_rooms for delete
  using (public.is_admin());

notify pgrst, 'reload schema';
