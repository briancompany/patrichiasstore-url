ALTER POLICY "Staff can read quotation pdfs" ON storage.objects
TO authenticated
USING (
  bucket_id = 'quotations'
  AND (
    (owner_id = (select auth.uid())::text
      AND (select public.has_staff_role((select auth.uid()), 'quotation_staff')))
    OR (select public.has_staff_role((select auth.uid()), 'admin'))
  )
);