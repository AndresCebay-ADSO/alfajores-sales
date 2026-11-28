-- ====================================================================
-- ESQUEMA DE BASE DE DATOS SUPABASE — DILETOO
-- ====================================================================

-- 1. Tabla de Sabores e Inventario
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  stock INT NOT NULL DEFAULT 10 CHECK (stock >= 0),
  price INT NOT NULL DEFAULT 4000 CHECK (price >= 0),
  image_url TEXT NOT NULL,
  notes TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabla de Transacciones y Ventas (Efectivo / Nequi / Pendiente / Consumo)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  amount INT NOT NULL DEFAULT 4000 CHECK (amount >= 0),
  method TEXT NOT NULL CHECK (method IN ('efectivo', 'nequi', 'pendiente', 'consumido')),
  debtor_name TEXT CHECK (debtor_name IS NULL OR char_length(debtor_name) <= 50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT valid_amount_by_method CHECK (
    (method = 'consumido' AND amount = 0) OR
    (method <> 'consumido' AND amount > 0)
  )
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

-- 5. Datos Iniciales: La caja completa de 30 unidades Diletoo ($4.000 c/u)
INSERT INTO public.products (id, name, category, stock, price, image_url, notes)
VALUES 
  ('alfajor-dulce-leche', 'Dulce de Leche Clásico', 'Dulce de Leche', 10, 4000, '/images/alfajor-dulce-leche-gemini.jpeg', 'Arequipe artesanal tradicional con cobertura blanca decorada'),
  ('alfajor-maracuya', 'Cheesecake de Maracuyá', 'Maracuyá', 10, 4000, '/images/alfajor-maracuya-gemini.jpeg', 'Reducción natural de maracuyá y crema suave de queso'),
  ('alfajor-red-velvet', 'Red Velvet Sublime', 'Red Velvet', 10, 4000, '/images/alfajor-red-velvet-gemini.jpeg', 'Masa aterciopelada de cacao noble con relleno cremoso y crumble')
ON CONFLICT (id) DO UPDATE SET 
  stock = EXCLUDED.stock,
  price = EXCLUDED.price;
