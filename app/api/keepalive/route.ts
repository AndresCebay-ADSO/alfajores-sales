import { NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json(
      {
        ok: false,
        reason: 'Supabase environment variables are not configured.',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  }

  try {
    // Consulta ligera solo de conteo para mantener activo el proyecto en Supabase
    // sin exponer filas, montos ni nombres de deudores públicamente ([H-03]).
    const { count, error } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Database ping failed',
          timestamp: new Date().toISOString(),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: 'Supabase keep-alive ping completed',
      activeProducts: count ?? 0,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Unexpected keep-alive error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
