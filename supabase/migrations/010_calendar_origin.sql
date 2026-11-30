-- Track which Google Calendar each event came from
-- "system" = created by Julis Leal Gestão (can be deleted from Google)
-- "primary" = imported from user's main calendar (NEVER delete from Google)
ALTER TABLE public.calendar_entries
  ADD COLUMN IF NOT EXISTS google_calendar_origin TEXT;

-- Expenses: recurring support + payment method
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS recurrence_frequency TEXT CHECK (recurrence_frequency IN ('mensal', 'trimestral', 'semestral', 'anual')),
  ADD COLUMN IF NOT EXISTS parent_expense_id UUID REFERENCES public.expenses(id),
  ADD COLUMN IF NOT EXISTS payment_method TEXT CHECK (payment_method IN ('pix', 'transferencia', 'cartao_credito', 'cartao_debito', 'boleto', 'dinheiro', 'outro'));

-- Expenses: brand tracking
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT 'julis_leal';

-- Contracts: brand tracking
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT 'julis_leal';

-- Weddings: brand tracking
ALTER TABLE public.weddings
  ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT 'julis_leal';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_expenses_wedding ON public.expenses(wedding_id) WHERE wedding_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_expenses_category ON public.expenses(category);
CREATE INDEX IF NOT EXISTS idx_calendar_origin ON public.calendar_entries(google_calendar_origin) WHERE google_calendar_origin IS NOT NULL;

-- Grants
GRANT ALL ON public.calendar_entries TO authenticated;
GRANT ALL ON public.settings TO authenticated;
GRANT ALL ON public.receipts TO authenticated;
GRANT ALL ON public.commissions TO authenticated;
GRANT ALL ON public.expenses TO authenticated;
GRANT ALL ON public.contracts TO authenticated;
GRANT ALL ON public.weddings TO authenticated;
