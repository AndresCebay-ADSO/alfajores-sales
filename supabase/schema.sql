-- ====================================================================
-- ESQUEMA DE BASE DE DATOS SUPABASE — DILETOO (SERIAUTOS LA 29)
-- ====================================================================

-- 1. Tabla de Sabores e Inventario
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  stock INT NOT NULL DEFAULT 10,
  price INT NOT NULL DEFAULT 3500,
  image_url TEXT NOT NULL,
  notes TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabla de Transacciones y Ventas (Efectivo / Nequi / Consumo)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  amount INT NOT NULL DEFAULT 3500,
  method TEXT NOT NULL CHECK (method IN ('efectivo', 'nequi', 'consumido')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Habilitar Supabase Realtime (WebSockets para actualización en vivo)
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;

-- 4. Datos Iniciales: La caja completa de 30 unidades Diletoo
INSERT INTO public.products (id, name, category, stock, price, image_url, notes)
VALUES 
  ('alfajor-dulce-leche', 'Dulce de Leche Clásico', 'Dulce de Leche', 10, 3500, '/images/alfajor-dulce-leche-gemini.jpeg', 'Arequipe artesanal tradicional con cobertura blanca decorada'),
  ('alfajor-maracuya', 'Cheesecake de Maracuyá', 'Maracuyá', 10, 3500, '/images/alfajor-maracuya-gemini.jpeg', 'Reducción natural de maracuyá y crema suave de queso'),
  ('alfajor-red-velvet', 'Red Velvet Sublime', 'Red Velvet', 10, 3500, '/images/alfajor-red-velvet-gemini.jpeg', 'Masa aterciopelada de cacao noble con relleno cremoso y crumble')
ON CONFLICT (id) DO UPDATE SET 
  stock = EXCLUDED.stock,
  price = EXCLUDED.price;

-- 5. Consulta para Cuadre de Caja (Vista rápida)
-- SELECT 
--   SUM(CASE WHEN method = 'efectivo' THEN amount ELSE 0 END) AS total_efectivo_cajon,
--   SUM(CASE WHEN method = 'nequi' THEN amount ELSE 0 END) AS total_nequi_digital,
--   SUM(amount) AS total_ventas,
--   COUNT(CASE WHEN method != 'consumido' THEN 1 END) AS unidades_vendidas,
--   COUNT(CASE WHEN method = 'consumido' THEN 1 END) AS unidades_consumidas
-- FROM public.transactions;
