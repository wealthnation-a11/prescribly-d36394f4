ALTER PUBLICATION supabase_realtime ADD TABLE public.consultation_sessions;

CREATE POLICY "consultation_chat_participants_read_uploads"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat-files'
  AND (storage.foldername(name))[2] = 'consultation'
  AND EXISTS (
    SELECT 1
    FROM public.consultation_sessions AS session
    WHERE session.id::text = (storage.foldername(name))[3]
      AND (select auth.uid()) IN (session.patient_id, session.doctor_id)
  )
);