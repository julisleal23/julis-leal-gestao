-- Migration 012: Calendar enhancements for full editing, timezone fix, and rich events
-- Adds time columns, location, Google metadata, and attendees

ALTER TABLE public.calendar_entries
  ADD COLUMN IF NOT EXISTS start_time TEXT,
  ADD COLUMN IF NOT EXISTS end_time TEXT,
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS google_html_link TEXT,
  ADD COLUMN IF NOT EXISTS google_calendar_id TEXT,
  ADD COLUMN IF NOT EXISTS attendees JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS recurrence_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.clients(id),
  ADD COLUMN IF NOT EXISTS contract_id UUID REFERENCES public.contracts(id);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_calendar_category ON public.calendar_entries(category);
CREATE INDEX IF NOT EXISTS idx_calendar_client ON public.calendar_entries(client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_calendar_contract ON public.calendar_entries(contract_id) WHERE contract_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_calendar_google_cal ON public.calendar_entries(google_calendar_id) WHERE google_calendar_id IS NOT NULL;

-- Grants
GRANT ALL ON public.calendar_entries TO authenticated;
GRANT ALL ON public.calendar_entries TO service_role;
GRANT ALL ON public.settings TO service_role;
GRANT ALL ON public.clients TO service_role;
GRANT ALL ON public.weddings TO service_role;
GRANT ALL ON public.contracts TO service_role;
GRANT ALL ON public.installments TO service_role;
GRANT ALL ON public.package_configs TO service_role;
GRANT ALL ON public.addon_configs TO service_role;
GRANT ALL ON public.wedding_journey_steps TO service_role;
GRANT ALL ON public.delivery_deadlines TO service_role;
