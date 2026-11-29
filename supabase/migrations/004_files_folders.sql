-- ============================================
-- FILE MANAGER: FOLDERS
-- ============================================

CREATE TABLE IF NOT EXISTS public.folders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  parent_id UUID REFERENCES public.folders(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_folders_parent ON public.folders(parent_id);

ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "folders_all" ON public.folders FOR ALL USING (true) WITH CHECK (true);

-- Add folder_id to attachments for file manager grouping
ALTER TABLE public.attachments ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES public.folders(id);
ALTER TABLE public.attachments ADD COLUMN IF NOT EXISTS file_type TEXT DEFAULT 'other';

-- Seed default folders
INSERT INTO public.folders (id, name, parent_id) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Contratos', NULL),
  ('00000000-0000-0000-0000-000000000002', 'Propostas', NULL),
  ('00000000-0000-0000-0000-000000000003', 'Comprovantes', NULL),
  ('00000000-0000-0000-0000-000000000004', 'Casamentos', NULL)
ON CONFLICT (id) DO NOTHING;
