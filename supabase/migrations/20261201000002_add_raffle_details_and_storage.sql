-- Información pública de la rifa (descripción, premio, valor, fecha de juego, lotería e imagen opcional)

ALTER TABLE public.raffle_settings
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS prize TEXT,
  ADD COLUMN IF NOT EXISTS ticket_price TEXT,
  ADD COLUMN IF NOT EXISTS draw_date TEXT,
  ADD COLUMN IF NOT EXISTS lottery_name TEXT,
  ADD COLUMN IF NOT EXISTS prize_image_url TEXT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'raffle-images',
  'raffle-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public can view raffle images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'raffle-images');

CREATE POLICY "Authenticated admin can upload raffle images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'raffle-images');

CREATE POLICY "Authenticated admin can update raffle images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'raffle-images')
WITH CHECK (bucket_id = 'raffle-images');

CREATE POLICY "Authenticated admin can delete raffle images"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'raffle-images');
