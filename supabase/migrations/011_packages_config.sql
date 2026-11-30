-- Packages configuration table (editable pricing with version history)
CREATE TABLE IF NOT EXISTS public.package_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand TEXT NOT NULL DEFAULT 'julis_leal',
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  services TEXT[] NOT NULL DEFAULT '{}',
  photographers_count INT NOT NULL DEFAULT 2,
  coverage_hours INT NOT NULL DEFAULT 8,
  includes TEXT[] NOT NULL DEFAULT '{}',
  price NUMERIC(12,2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add-ons / extras
CREATE TABLE IF NOT EXISTS public.addon_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand TEXT NOT NULL DEFAULT 'julis_leal',
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  price NUMERIC(12,2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bride's journey workflow steps
CREATE TABLE IF NOT EXISTS public.wedding_journey_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wedding_id UUID NOT NULL REFERENCES public.weddings(id) ON DELETE CASCADE,
  step_key TEXT NOT NULL,
  step_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluido', 'pulado')),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(wedding_id, step_key)
);

-- Delivery tracking with business-day deadlines
CREATE TABLE IF NOT EXISTS public.delivery_deadlines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wedding_id UUID NOT NULL REFERENCES public.weddings(id) ON DELETE CASCADE,
  delivery_type TEXT NOT NULL CHECK (delivery_type IN ('same_day', 'previa', 'final', 'album')),
  event_date DATE NOT NULL,
  deadline_date DATE NOT NULL,
  delivered_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'entregue', 'atrasado')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(wedding_id, delivery_type)
);

-- Seed Julis Leal 2027/2028 packages
INSERT INTO public.package_configs (brand, name, slug, services, photographers_count, coverage_hours, includes, price, valid_from) VALUES
  ('julis_leal', 'Pure', 'pure', '{fotografia}', 2, 8, '{Making of noiva e noivo,Mais de 800 fotos editadas,Galeria online,Previa na semana}', 5800.00, '2027-01-01'),
  ('julis_leal', 'Alure', 'alure', '{fotografia,pre_wedding}', 2, 10, '{Pre-wedding,Making of noiva e noivo,Mais de 1000 fotos editadas,Album 25x25 incluso,Previa same day}', 7800.00, '2027-01-01'),
  ('julis_leal', 'Duetto', 'duetto', '{fotografia,filmagem}', 2, 10, '{Foto + Video com Victtoria Films,Making of,Galeria online,Previa}', 0.00, '2027-01-01')
ON CONFLICT DO NOTHING;

-- Seed add-ons
INSERT INTO public.addon_configs (brand, name, slug, price, valid_from) VALUES
  ('julis_leal', 'Pre-wedding', 'pre-wedding', 1600.00, '2027-01-01'),
  ('julis_leal', 'Civil + Mini ensaio + Almoco', 'civil-mini-ensaio', 2500.00, '2027-01-01'),
  ('julis_leal', 'Hora extra', 'hora-extra', 500.00, '2027-01-01'),
  ('julis_leal', 'Album Pais 20x20', 'album-pais-20x20', 1800.00, '2027-01-01'),
  ('julis_leal', 'Album M 25x25', 'album-m-25x25', 1950.00, '2027-01-01'),
  ('julis_leal', 'Album G 30x30', 'album-g-30x30', 2800.00, '2027-01-01')
ON CONFLICT DO NOTHING;

-- Seed lealprods packages
INSERT INTO public.package_configs (brand, name, slug, services, photographers_count, coverage_hours, includes, price, valid_from) VALUES
  ('lealprods', 'Foto Evento', 'foto-evento', '{fotografia}', 1, 0, '{Cobertura fotografica}', 2000.00, '2027-01-01'),
  ('lealprods', 'Foto + Video Evento', 'foto-video-evento', '{fotografia,filmagem}', 2, 0, '{Foto e video do evento}', 3000.00, '2027-01-01')
ON CONFLICT DO NOTHING;

INSERT INTO public.addon_configs (brand, name, slug, price, valid_from) VALUES
  ('lealprods', 'Hora extra', 'hora-extra-lp', 350.00, '2027-01-01')
ON CONFLICT DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_package_configs_brand ON public.package_configs(brand);
CREATE INDEX IF NOT EXISTS idx_addon_configs_brand ON public.addon_configs(brand);
CREATE INDEX IF NOT EXISTS idx_journey_steps_wedding ON public.wedding_journey_steps(wedding_id);
CREATE INDEX IF NOT EXISTS idx_delivery_deadlines_wedding ON public.delivery_deadlines(wedding_id);

-- Grants
GRANT ALL ON public.package_configs TO authenticated;
GRANT ALL ON public.addon_configs TO authenticated;
GRANT ALL ON public.wedding_journey_steps TO authenticated;
GRANT ALL ON public.delivery_deadlines TO authenticated;

-- RLS
ALTER TABLE public.package_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addon_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_journey_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_deadlines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read/write package_configs" ON public.package_configs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated read/write addon_configs" ON public.addon_configs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated read/write journey_steps" ON public.wedding_journey_steps FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated read/write delivery_deadlines" ON public.delivery_deadlines FOR ALL TO authenticated USING (true) WITH CHECK (true);
