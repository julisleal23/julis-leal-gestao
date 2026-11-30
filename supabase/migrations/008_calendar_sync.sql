-- Add google_event_id to calendar_entries for bidirectional sync
ALTER TABLE public.calendar_entries
  ADD COLUMN IF NOT EXISTS google_event_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS google_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_calendar_google_event ON public.calendar_entries(google_event_id)
  WHERE google_event_id IS NOT NULL;

-- Store sync token for incremental sync
-- key = 'google_calendar_sync_token', value = the nextSyncToken from Google
-- (uses existing settings table from migration 002)

-- Grant service_role full access (needed for API routes that bypass RLS)
GRANT ALL ON public.calendar_entries TO service_role;
GRANT ALL ON public.settings TO service_role;
