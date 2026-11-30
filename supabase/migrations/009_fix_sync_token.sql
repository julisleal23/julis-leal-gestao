-- Clean up the old sync token (was for the wrong calendar "Julis Leal Gestão")
-- The new code uses "google_calendar_sync_token_primary" for the primary calendar
DELETE FROM public.settings WHERE key = 'google_calendar_sync_token';

-- Ensure grants for service_role on all needed tables
GRANT ALL ON public.calendar_entries TO authenticated;
GRANT ALL ON public.settings TO authenticated;
