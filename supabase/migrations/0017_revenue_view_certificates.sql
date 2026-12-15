-- Include certificate title and payer email in revenue_entries view
CREATE OR REPLACE VIEW public.revenue_entries
WITH (security_invoker = true)
AS
SELECT
  p.id,
  p.purpose AS source,
  coalesce(c.title_ar, sp.title_ar, cert.title_ar, p.note, '') AS item_title,
  p.amount_egp,
  p.method,
  p.sender_number,
  p.transferred_at,
  p.submitted_at,
  p.decided_at,
  pr.full_name AS payer_name,
  pr.phone AS payer_phone,
  null::text AS payer_email,
  p.installment_number
FROM public.payments p
JOIN public.profiles pr ON pr.id = p.student_id
LEFT JOIN public.courses c ON c.id = p.course_id
LEFT JOIN public.scholarship_enrollments se ON se.id = p.scholarship_enrollment_id
LEFT JOIN public.scholarship_programs sp ON sp.id = se.program_id
LEFT JOIN public.certificates cert ON cert.id = p.certificate_id
WHERE p.status = 'approved'

UNION ALL

SELECT
  o.id,
  'product' AS source,
  pd.title_ar AS item_title,
  o.amount_egp,
  o.method,
  o.sender_number,
  o.transferred_at,
  o.submitted_at,
  o.decided_at,
  o.buyer_name AS payer_name,
  o.buyer_phone AS payer_phone,
  o.buyer_email AS payer_email,
  null::smallint AS installment_number
FROM public.product_orders o
JOIN public.products pd ON pd.id = o.product_id
WHERE o.status = 'approved';
