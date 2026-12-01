-- Talonario Digital de Rifas (00 - 99)
-- Tabla principal, semillas 00..99, RLS y Realtime

CREATE TABLE IF NOT EXISTS public.tickets (
  number TEXT PRIMARY KEY CHECK (number ~ '^[0-9]{2}$'),
  buyer_name TEXT,
  phone TEXT,
  is_paid BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_tickets_updated_at()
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

DROP TRIGGER IF EXISTS trg_tickets_updated_at ON public.tickets;
CREATE TRIGGER trg_tickets_updated_at
BEFORE UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.set_tickets_updated_at();

INSERT INTO public.tickets (number)
SELECT lpad(n::text, 2, '0')
FROM generate_series(0, 99) AS n
ON CONFLICT (number) DO NOTHING;

ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON public.tickets TO anon;
GRANT SELECT, UPDATE, DELETE ON public.tickets TO authenticated;

CREATE POLICY "Public read access for tickets"
ON public.tickets
FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Public can reserve available tickets"
ON public.tickets
FOR UPDATE
TO anon
USING (buyer_name IS NULL)
WITH CHECK (
  buyer_name IS NOT NULL
  AND length(trim(buyer_name)) > 0
  AND is_paid = false
);

CREATE POLICY "Authenticated admin can update any ticket"
ON public.tickets
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated admin can delete any ticket"
ON public.tickets
FOR DELETE
TO authenticated
USING (true);

ALTER TABLE public.tickets REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;
