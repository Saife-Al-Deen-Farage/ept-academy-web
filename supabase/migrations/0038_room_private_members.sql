-- 0038_room_private_members.sql
-- Allow admin to restrict a live room to specific selected members and message them as a group

alter table public.live_rooms
  add column if not exists is_members_only boolean not null default false,
  add column if not exists allowed_member_ids uuid[] not null default '{}'::uuid[];

notify pgrst, 'reload schema';
