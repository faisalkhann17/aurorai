-- Datasets table
CREATE TABLE public.datasets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  row_count INTEGER NOT NULL DEFAULT 0,
  column_count INTEGER NOT NULL DEFAULT 0,
  columns JSONB NOT NULL DEFAULT '[]'::jsonb,
  storage_path TEXT,
  source TEXT NOT NULL DEFAULT 'browser',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.datasets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own datasets" ON public.datasets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own datasets" ON public.datasets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own datasets" ON public.datasets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own datasets" ON public.datasets FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_datasets_updated_at
BEFORE UPDATE ON public.datasets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_datasets_user_created ON public.datasets(user_id, created_at DESC);

-- Saved analyses table
CREATE TABLE public.saved_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Untitled analysis',
  chart_type TEXT NOT NULL DEFAULT 'bar',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.saved_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own analyses" ON public.saved_analyses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own analyses" ON public.saved_analyses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own analyses" ON public.saved_analyses FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own analyses" ON public.saved_analyses FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_saved_analyses_updated_at
BEFORE UPDATE ON public.saved_analyses
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_saved_analyses_user_dataset ON public.saved_analyses(user_id, dataset_id);

-- Storage bucket for raw dataset files (private)
INSERT INTO storage.buckets (id, name, public) VALUES ('dataset-files', 'dataset-files', false);

CREATE POLICY "Users view own dataset files"
ON storage.objects FOR SELECT
USING (bucket_id = 'dataset-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users upload own dataset files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'dataset-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users delete own dataset files"
ON storage.objects FOR DELETE
USING (bucket_id = 'dataset-files' AND auth.uid()::text = (storage.foldername(name))[1]);