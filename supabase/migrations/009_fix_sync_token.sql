-- Clean up old sync tokens (were for wrong calendar)
DELETE FROM public.settings WHERE key = 'google_calendar_sync_token';
DELETE FROM public.settings WHERE key = 'google_calendar_sync_token_primary';
DELETE FROM public.settings WHERE key = 'gcal_sync_token_primary';
DELETE FROM public.settings WHERE key = 'gcal_sync_token_system';

-- Ensure grants
GRANT ALL ON public.calendar_entries TO authenticated;
GRANT ALL ON public.settings TO authenticated;
GRANT ALL ON public.receipts TO authenticated;
GRANT ALL ON public.commissions TO authenticated;
