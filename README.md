# 🍪 Alfajores Gourmet — POS & Inventory App

Mini aplicación web moderna diseñada para la gestión de inventario, punto de venta táctil y control financiero para la venta de alfajores artesanales.

---

## 🚀 Inicio Rápido en Casa

### 1. Clonar e Instalar
```bash
git clone https://github.com/AndresCebay-ADSO/alfajores-sales.git
cd alfajores-sales
npm install
npm run dev
```
Abre en tu navegador: `http://localhost:3000`

---

## 📦 Integración con Supabase (Opcional para Realtime)
En la carpeta `supabase/schema.sql` tienes el script completo de base de datos listo para copiar y pegar en el SQL Editor de Supabase:
1. Crea tu proyecto en [Supabase](https://supabase.com).
2. Ejecuta el script de `supabase/schema.sql`.
3. Instala el cliente de Supabase:
   ```bash
   npm install @supabase/supabase-js @supabase/ssr
   ```
4. Agrega tus credenciales en `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=tu_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_supabase_anon_key
   ```

---

## ☁️ Deploy en Vercel
1. Conecta tu repositorio de GitHub en Vercel.
2. Vercel detecta Next.js automáticamente.
3. Clic en **Deploy** y compila en 30 segundos.
