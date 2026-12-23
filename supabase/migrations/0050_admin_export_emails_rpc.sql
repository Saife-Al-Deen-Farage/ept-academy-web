-- Migration 0050: Admin-only RPC to export all registered users' emails in order
CREATE OR REPLACE FUNCTION public.get_admin_users_emails()
RETURNS TABLE (
  id uuid,
  full_name text,
  email text,
  phone text,
  role text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can export user emails';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    u.email::text,
    p.phone,
    p.role::text,
    p.created_at
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  WHERE p.role <> 'admin'
    AND u.email IS NOT NULL
    AND u.email <> ''
  ORDER BY p.created_at ASC;
END;
$$;
