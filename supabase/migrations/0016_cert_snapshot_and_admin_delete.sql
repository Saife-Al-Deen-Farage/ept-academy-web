-- Freeze certificate template design at issuance time + allow admin to delete certificates
ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS template_snapshot jsonb;

DROP POLICY IF EXISTS "certificates_delete_admin" ON public.certificates;
CREATE POLICY "certificates_delete_admin"
  ON public.certificates FOR DELETE
  TO authenticated
  USING (public.is_admin());
