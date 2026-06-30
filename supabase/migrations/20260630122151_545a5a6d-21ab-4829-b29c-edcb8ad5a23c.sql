
DROP POLICY IF EXISTS "car photos read" ON storage.objects;
CREATE POLICY "car photos owner read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'car-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
