-- Create a private storage bucket for chat attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-attachments',
  'chat-attachments',
  false,
  20971520, -- 20 MB
  ARRAY['image/png','image/jpeg','image/jpg','image/webp','image/gif','application/pdf','text/plain','text/csv','text/markdown','application/json']
)
ON CONFLICT (id) DO NOTHING;

-- RLS policies: each user can only access their own folder (named after their user id)
CREATE POLICY "Users view own attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'chat-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users upload own attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'chat-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users delete own attachments"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'chat-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);