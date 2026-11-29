-- ============================================
-- DELIVERIES
-- ============================================

CREATE TABLE IF NOT EXISTS public.deliveries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wedding_id UUID NOT NULL REFERENCES public.weddings(id),
  wedding_label TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'aguardando' CHECK (status IN ('aguardando', 'em_producao', 'revisao', 'aprovado', 'entregue')),
  delivery_date DATE,
  tracking_link TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.delivery_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('fotos', 'video', 'teaser', 'album', 'filme', 'highlights', 'making_of')),
  label TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_deliveries_wedding ON public.deliveries(wedding_id);
CREATE INDEX idx_deliveries_status ON public.deliveries(status);
CREATE INDEX idx_delivery_items_delivery ON public.delivery_items(delivery_id);

ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "deliveries_all" ON public.deliveries FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "delivery_items_all" ON public.delivery_items FOR ALL USING (true) WITH CHECK (true);
