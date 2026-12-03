-- Migration 014: Conciliacao bancaria por importacao de extrato (OFX/CSV)
-- Nenhuma integracao com banco: a Julis baixa o extrato e importa no sistema.

CREATE TABLE IF NOT EXISTS public.bank_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key TEXT NOT NULL UNIQUE,
  fitid TEXT,
  account_label TEXT,
  posted_at DATE NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  source_file TEXT,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'conciliado', 'ignorado')),
  installment_id UUID REFERENCES public.installments(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  confirmed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_tx_status ON public.bank_transactions(status);
CREATE INDEX IF NOT EXISTS idx_bank_tx_posted ON public.bank_transactions(posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_bank_tx_installment ON public.bank_transactions(installment_id) WHERE installment_id IS NOT NULL;

ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bank_transactions_all" ON public.bank_transactions;
CREATE POLICY "bank_transactions_all" ON public.bank_transactions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

GRANT ALL ON public.bank_transactions TO authenticated;
GRANT ALL ON public.bank_transactions TO service_role;
GRANT ALL ON public.installments TO authenticated;
GRANT ALL ON public.installments TO service_role;
