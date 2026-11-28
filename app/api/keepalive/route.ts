import { NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json(
      {
        ok: false,
        reason: 'Supabase environment variables are not configured yet.',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  }

  try {
    const [{ data: products, error: prodError }, { data: transactions, error: txError }] =
      await Promise.all([
        supabase.from('products').select('*').order('id', { ascending: true }),
        supabase
          .from('transactions')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

    if (prodError || txError) {
      return NextResponse.json(
        {
          ok: false,
          error: (prodError || txError)?.message,
          timestamp: new Date().toISOString(),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: 'Supabase keep-alive & snapshot completed',
      timestamp: new Date().toISOString(),
      counts: {
        products: products?.length ?? 0,
        transactions: transactions?.length ?? 0,
      },
      snapshot: {
        products: products ?? [],
        transactions: transactions ?? [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
