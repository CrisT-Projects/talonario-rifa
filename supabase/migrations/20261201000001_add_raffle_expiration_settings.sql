-- Fecha de expiración de la rifa y bloqueo automático por RLS

CREATE TABLE IF NOT EXISTS public.raffle_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_raffle_settings_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_raffle_settings_updated_at
BEFORE UPDATE ON public.raffle_settings
FOR EACH ROW
EXECUTE FUNCTION public.set_raffle_settings_updated_at();

INSERT INTO public.raffle_settings (id, expires_at)
VALUES (1, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.raffle_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.raffle_settings TO anon, authenticated;
GRANT UPDATE ON public.raffle_settings TO authenticated;

CREATE POLICY "Public read access for raffle settings"
ON public.raffle_settings
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Authenticated admin can update raffle settings"
ON public.raffle_settings
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (id = 1);

ALTER TABLE public.raffle_settings REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.raffle_settings;

ALTER POLICY "Public can reserve available tickets"
ON public.tickets
USING (
  buyer_name IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.raffle_settings rs
    WHERE rs.id = 1
      AND rs.expires_at IS NOT NULL
      AND rs.expires_at <= now()
  )
)
WITH CHECK (
  buyer_name IS NOT NULL
  AND length(trim(buyer_name)) > 0
  AND is_paid = false
  AND NOT EXISTS (
    SELECT 1
    FROM public.raffle_settings rs
    WHERE rs.id = 1
      AND rs.expires_at IS NOT NULL
      AND rs.expires_at <= now()
  )
);

ALTER POLICY "Authenticated admin can update any ticket"
ON public.tickets
USING (
  NOT EXISTS (
    SELECT 1
    FROM public.raffle_settings rs
    WHERE rs.id = 1
      AND rs.expires_at IS NOT NULL
      AND rs.expires_at <= now()
  )
)
WITH CHECK (
  NOT EXISTS (
    SELECT 1
    FROM public.raffle_settings rs
    WHERE rs.id = 1
      AND rs.expires_at IS NOT NULL
      AND rs.expires_at <= now()
  )
);

ALTER POLICY "Authenticated admin can delete any ticket"
ON public.tickets
USING (
  NOT EXISTS (
    SELECT 1
    FROM public.raffle_settings rs
    WHERE rs.id = 1
      AND rs.expires_at IS NOT NULL
      AND rs.expires_at <= now()
  )
);
