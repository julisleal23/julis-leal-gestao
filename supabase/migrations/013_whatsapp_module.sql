-- Migration 013: Modulo WhatsApp (caixa de entrada, funil, templates de utilidade,
-- custo por mensagem, log de webhooks com idempotencia e fila de retry)

-- ============================================
-- 1. CONVERSAS (uma por telefone)
-- ============================================
CREATE TABLE IF NOT EXISTS public.whatsapp_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL UNIQUE,
  contact_name TEXT,
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  wedding_id UUID REFERENCES public.weddings(id) ON DELETE SET NULL,
  funnel_stage TEXT NOT NULL DEFAULT 'novo'
    CHECK (funnel_stage IN ('novo', 'em_conversa', 'proposta_enviada', 'negociando', 'fechado', 'perdido')),
  wedding_date DATE,
  last_message_at TIMESTAMPTZ,
  last_incoming_at TIMESTAMPTZ,
  last_message_preview TEXT,
  unread_count INT NOT NULL DEFAULT 0,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_conv_last_message ON public.whatsapp_conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_conv_lead ON public.whatsapp_conversations(lead_id) WHERE lead_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wa_conv_client ON public.whatsapp_conversations(client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wa_conv_stage ON public.whatsapp_conversations(funnel_stage);

-- ============================================
-- 2. TEMPLATES DE UTILIDADE (desligados ate a Julis aprovar)
-- ============================================
CREATE TABLE IF NOT EXISTS public.whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'utility' CHECK (category IN ('utility', 'marketing', 'authentication')),
  language TEXT NOT NULL DEFAULT 'pt_BR',
  body TEXT NOT NULL,
  variables JSONB NOT NULL DEFAULT '[]'::jsonb,
  trigger_type TEXT NOT NULL DEFAULT 'manual'
    CHECK (trigger_type IN ('manual', 'parcela_vencendo', 'reuniao_pre_casamento', 'entrega_previa', 'entrega_final')),
  days_before INT NOT NULL DEFAULT 2,
  meta_status TEXT NOT NULL DEFAULT 'nao_enviado'
    CHECK (meta_status IN ('nao_enviado', 'PENDING', 'APPROVED', 'REJECTED', 'PAUSED', 'DISABLED', 'IN_APPEAL', 'FLAGGED')),
  meta_template_id TEXT,
  meta_rejection_reason TEXT,
  approved_by_julis BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  automation_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.whatsapp_templates (name, label, body, variables, trigger_type, days_before) VALUES
  ('lembrete_parcela', 'Lembrete de parcela',
   'Olá, {{1}}! Passando para lembrar que a parcela {{2}} do seu contrato, no valor de {{3}}, vence em {{4}}. Se o pagamento já foi feito, pode desconsiderar esta mensagem.',
   '[{"key":"nome","example":"Ana"},{"key":"numero_parcela","example":"2"},{"key":"valor","example":"R$ 1.500,00"},{"key":"vencimento","example":"10/03/2027"}]'::jsonb,
   'parcela_vencendo', 3),
  ('lembrete_reuniao_pre_casamento', 'Reunião pré-casamento',
   'Olá, {{1}}! Lembrete da nossa reunião pré-casamento marcada para {{2}} às {{3}}. Se precisar ajustar o horário, é só responder por aqui.',
   '[{"key":"nome","example":"Ana"},{"key":"data","example":"15/04/2027"},{"key":"horario","example":"19:00"}]'::jsonb,
   'reuniao_pre_casamento', 2),
  ('entrega_previa', 'Entrega da prévia',
   'Olá, {{1}}! A prévia das fotos do seu casamento está pronta. Você pode acessar pelo link: {{2}}',
   '[{"key":"nome","example":"Ana"},{"key":"link","example":"https://galeria.exemplo.com/ana-e-joao"}]'::jsonb,
   'entrega_previa', 0),
  ('entrega_final', 'Entrega final',
   'Olá, {{1}}! A galeria final do seu casamento está disponível. Você pode acessar pelo link: {{2}}',
   '[{"key":"nome","example":"Ana"},{"key":"link","example":"https://galeria.exemplo.com/ana-e-joao"}]'::jsonb,
   'entrega_final', 0)
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- 3. MENSAGENS: novas colunas (conversa, tipo, origem, custo, retry)
-- ============================================
ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS conversation_id UUID REFERENCES public.whatsapp_conversations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS message_type TEXT NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'api',
  ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.whatsapp_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS template_name TEXT,
  ADD COLUMN IF NOT EXISTS pricing_category TEXT,
  ADD COLUMN IF NOT EXISTS billable BOOLEAN,
  ADD COLUMN IF NOT EXISTS estimated_cost_brl NUMERIC(10,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS error_code TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payload JSONB,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS sent_by UUID;

ALTER TABLE public.whatsapp_messages DROP CONSTRAINT IF EXISTS whatsapp_messages_status_check;
ALTER TABLE public.whatsapp_messages
  ADD CONSTRAINT whatsapp_messages_status_check
  CHECK (status IN ('received', 'queued', 'sent', 'delivered', 'read', 'failed'));

ALTER TABLE public.whatsapp_messages DROP CONSTRAINT IF EXISTS whatsapp_messages_source_check;
ALTER TABLE public.whatsapp_messages
  ADD CONSTRAINT whatsapp_messages_source_check
  CHECK (source IN ('api', 'app', 'history'));

CREATE INDEX IF NOT EXISTS idx_wa_msg_conversation ON public.whatsapp_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_wa_msg_retry ON public.whatsapp_messages(next_retry_at) WHERE status = 'queued';

-- Backfill: cria conversas para mensagens antigas
INSERT INTO public.whatsapp_conversations (phone, lead_id, client_id, last_message_at)
SELECT
  m.phone,
  (array_agg(m.lead_id) FILTER (WHERE m.lead_id IS NOT NULL))[1],
  (array_agg(m.client_id) FILTER (WHERE m.client_id IS NOT NULL))[1],
  MAX(m.created_at)
FROM public.whatsapp_messages m
GROUP BY m.phone
ON CONFLICT (phone) DO NOTHING;

UPDATE public.whatsapp_messages m
SET conversation_id = c.id
FROM public.whatsapp_conversations c
WHERE m.phone = c.phone AND m.conversation_id IS NULL;

UPDATE public.whatsapp_conversations c
SET last_incoming_at = sub.last_in
FROM (
  SELECT conversation_id, MAX(created_at) AS last_in
  FROM public.whatsapp_messages
  WHERE direction = 'incoming'
  GROUP BY conversation_id
) sub
WHERE c.id = sub.conversation_id AND c.last_incoming_at IS NULL;

-- ============================================
-- 4. LOG DE WEBHOOKS (idempotencia + retry)
-- ============================================
CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_hash TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  next_retry_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_wa_events_retry ON public.whatsapp_webhook_events(next_retry_at) WHERE status = 'failed';
CREATE INDEX IF NOT EXISTS idx_wa_events_received ON public.whatsapp_webhook_events(received_at DESC);

-- ============================================
-- 5. ENVIOS DE TEMPLATE (log + trava contra envio duplicado)
-- ============================================
CREATE TABLE IF NOT EXISTS public.whatsapp_template_sends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID REFERENCES public.whatsapp_templates(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.whatsapp_conversations(id) ON DELETE SET NULL,
  message_id UUID REFERENCES public.whatsapp_messages(id) ON DELETE SET NULL,
  phone TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  trigger_type TEXT,
  entity_id UUID,
  variables JSONB NOT NULL DEFAULT '[]'::jsonb,
  mode TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual', 'automatico')),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'skipped')),
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_tpl_sends_created ON public.whatsapp_template_sends(created_at DESC);

-- ============================================
-- 6. updated_at triggers
-- ============================================
CREATE OR REPLACE FUNCTION public.wa_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_wa_conversations_updated_at ON public.whatsapp_conversations;
CREATE TRIGGER trg_wa_conversations_updated_at
  BEFORE UPDATE ON public.whatsapp_conversations
  FOR EACH ROW EXECUTE FUNCTION public.wa_set_updated_at();

DROP TRIGGER IF EXISTS trg_wa_templates_updated_at ON public.whatsapp_templates;
CREATE TRIGGER trg_wa_templates_updated_at
  BEFORE UPDATE ON public.whatsapp_templates
  FOR EACH ROW EXECUTE FUNCTION public.wa_set_updated_at();

-- ============================================
-- 7. RLS (sempre TO authenticated)
-- ============================================
ALTER TABLE public.whatsapp_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_template_sends ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wa_conversations_all" ON public.whatsapp_conversations;
CREATE POLICY "wa_conversations_all" ON public.whatsapp_conversations
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "wa_templates_all" ON public.whatsapp_templates;
CREATE POLICY "wa_templates_all" ON public.whatsapp_templates
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "wa_webhook_events_select" ON public.whatsapp_webhook_events;
CREATE POLICY "wa_webhook_events_select" ON public.whatsapp_webhook_events
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "wa_template_sends_select" ON public.whatsapp_template_sends;
CREATE POLICY "wa_template_sends_select" ON public.whatsapp_template_sends
  FOR SELECT TO authenticated USING (true);

-- ============================================
-- 8. GRANTS
-- ============================================
GRANT ALL ON public.whatsapp_conversations TO authenticated;
GRANT ALL ON public.whatsapp_templates TO authenticated;
GRANT SELECT ON public.whatsapp_webhook_events TO authenticated;
GRANT SELECT ON public.whatsapp_template_sends TO authenticated;
GRANT ALL ON public.whatsapp_messages TO authenticated;

GRANT ALL ON public.whatsapp_conversations TO service_role;
GRANT ALL ON public.whatsapp_templates TO service_role;
GRANT ALL ON public.whatsapp_webhook_events TO service_role;
GRANT ALL ON public.whatsapp_template_sends TO service_role;
GRANT ALL ON public.whatsapp_messages TO service_role;
GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.clients TO service_role;
GRANT ALL ON public.weddings TO service_role;
GRANT ALL ON public.contracts TO service_role;
GRANT ALL ON public.installments TO service_role;
GRANT ALL ON public.calendar_entries TO service_role;
GRANT ALL ON public.deliveries TO service_role;
GRANT ALL ON public.delivery_deadlines TO service_role;
GRANT ALL ON public.package_configs TO service_role;
GRANT ALL ON public.addon_configs TO service_role;
GRANT ALL ON public.settings TO service_role;

-- ============================================
-- 9. REALTIME (caixa de entrada ao vivo)
-- ============================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'whatsapp_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_messages;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'whatsapp_conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_conversations;
  END IF;
END $$;
