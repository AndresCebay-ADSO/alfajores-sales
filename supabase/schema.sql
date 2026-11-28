-- ====================================================================
-- ESQUEMA DE BASE DE DATOS SUPABASE — DILETOO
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

-- 2. Tabla de Transacciones y Ventas (Efectivo / Nequi / Pendiente / Consumo)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  amount INT NOT NULL DEFAULT 3500,
  method TEXT NOT NULL CHECK (method IN ('efectivo', 'nequi', 'pendiente', 'consumido')),
  pricing_mode TEXT NOT NULL DEFAULT 'normal' CHECK (pricing_mode IN ('normal', 'promo', 'combo')),
  debtor_name TEXT,
  items JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Permisos y Row Level Security (acceso para la app POS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir acceso total a products" ON public.products;
CREATE POLICY "Permitir acceso total a products"
  ON public.products FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir acceso total a transactions" ON public.transactions;
CREATE POLICY "Permitir acceso total a transactions"
  ON public.transactions FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4. Habilitar Supabase Realtime (WebSockets para actualización en vivo)
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;

-- 5. Datos Iniciales: La caja completa de 30 unidades Diletoo
INSERT INTO public.products (id, name, category, stock, price, image_url, notes)
VALUES 
  ('alfajor-dulce-leche', 'Dulce de Leche Clásico', 'Dulce de Leche', 10, 3500, '/images/alfajor-dulce-leche-gemini.jpeg', 'Arequipe artesanal tradicional con cobertura blanca decorada'),
  ('alfajor-maracuya', 'Cheesecake de Maracuyá', 'Maracuyá', 10, 3500, '/images/alfajor-maracuya-gemini.jpeg', 'Reducción natural de maracuyá y crema suave de queso'),
  ('alfajor-red-velvet', 'Red Velvet Sublime', 'Red Velvet', 10, 3500, '/images/alfajor-red-velvet-gemini.jpeg', 'Masa aterciopelada de cacao noble con relleno cremoso y crumble')
ON CONFLICT (id) DO UPDATE SET 
  stock = EXCLUDED.stock,
  price = EXCLUDED.price;
