-- Script SQL para Supabase (cuando llegues a casa)
-- 1. Tabla de sabores e inventario
CREATE TABLE IF NOT EXISTS public.alfajores_flavors (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  sabor TEXT NOT NULL,
  stock INT NOT NULL DEFAULT 8,
  precio_unitario INT NOT NULL DEFAULT 3500,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabla de historial de ventas
CREATE TABLE IF NOT EXISTS public.sales_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flavor_id TEXT REFERENCES public.alfajores_flavors(id),
  nombre TEXT NOT NULL,
  precio INT NOT NULL,
  tipo_venta TEXT NOT NULL CHECK (tipo_venta IN ('individual', 'promo', 'combo')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Habilitar Realtime para que la tía y tú vean los cambios al instante
ALTER PUBLICATION supabase_realtime ADD TABLE public.alfajores_flavors;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sales_history;

-- 4. Datos iniciales
INSERT INTO public.alfajores_flavors (id, nombre, sabor, stock, precio_unitario)
VALUES 
  ('dulce-de-leche', 'Dulce de Leche Clásico', 'Arequipe Artesanal', 8, 3500),
  ('cheesecake-maracuya', 'Cheesecake de Maracuyá', 'Maracuyá & Crema', 8, 3500),
  ('red-velvet', 'Red Velvet Sublime', 'Cacao & Vainilla', 8, 3500)
ON CONFLICT (id) DO NOTHING;
