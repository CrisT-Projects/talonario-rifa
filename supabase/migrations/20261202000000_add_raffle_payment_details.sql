-- Datos de cuenta / llave para pagos de la rifa

ALTER TABLE public.raffle_settings
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS payment_key TEXT,
  ADD COLUMN IF NOT EXISTS payment_holder TEXT;
