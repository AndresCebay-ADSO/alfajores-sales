'use client';

import React from 'react';
import { PaymentMethod, Transaction } from '@/types';
import { formatCOP } from '@/lib/format';

export type HistoryFilter = 'todos' | PaymentMethod;

interface HistorialTabProps {
  filteredTransactions: Transaction[];
  filteredHistoryTotal: number;
  historyFilter: HistoryFilter;
  pendingCount: number;
  onSelectFilter: (filter: HistoryFilter) => void;
  onSettlePending: (txId: string, paidMethod: 'efectivo' | 'nequi') => void;
  onUndo: (txId: string) => void;
}

export function HistorialTab({
  filteredTransactions,
  filteredHistoryTotal,
  historyFilter,
  pendingCount,
  onSelectFilter,
  onSettlePending,
  onUndo,
}: HistorialTabProps) {
  const filterTabs: { id: HistoryFilter; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'efectivo', label: 'Efectivo' },
    { id: 'nequi', label: 'Nequi' },
    { id: 'pendiente', label: `Por cobrar (${pendingCount})` },
    { id: 'consumido', label: 'Consumo interno' },
  ];

  return (
    <section className="max-w-2xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200">
        <div>
          <h2 className="text-lg font-bold text-neutral-900">Historial de Movimientos</h2>
          <p className="text-xs text-neutral-500">
            Registro cronológico con opción de cobro de pendientes o anulación.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
          <span>{filteredTransactions.length} registros</span>
          <span>·</span>
          <strong className="text-neutral-900">{formatCOP(filteredHistoryTotal)}</strong>
        </div>
      </div>

      {/* Filtros por método de pago */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectFilter(tab.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
              historyFilter === tab.id
                ? 'bg-neutral-900 text-white border-neutral-900'
                : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredTransactions.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-neutral-200 rounded-xl">
          <p className="text-sm text-neutral-500">
            No hay movimientos registrados para este filtro.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTransactions.map((tx) => {
            const isConsumed = tx.method === 'consumido';
            const isCash = tx.method === 'efectivo';
            const isPending = tx.method === 'pendiente';

            return (
              <div
                key={tx.id}
                className={`bg-white border rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm ${
                  isPending ? 'border-amber-200 bg-amber-50/30' : 'border-neutral-200'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <strong className="font-semibold text-neutral-900 text-sm">
                      {tx.productName}
                    </strong>
                    {tx.debtorName && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-900">
                        👤 {tx.debtorName}
                      </span>
                    )}
                    {tx.pricingMode === 'promo' && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800">
                        Promo
                      </span>
                    )}
                    {tx.pricingMode === 'combo' && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-900 text-white">
                        Combo 3x10k
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-neutral-500 font-medium block">
                    {isConsumed
                      ? 'Consumo interno'
                      : isPending
                      ? '⏳ Pendiente por cobrar'
                      : isCash
                      ? 'Efectivo'
                      : 'Nequi'}{' '}
                    ·{' '}
                    {new Date(tx.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <span className="font-semibold text-sm text-neutral-900">
                    {isConsumed ? '$ 0' : formatCOP(tx.amount)}
                  </span>

                  {isPending && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSettlePending(tx.id, 'efectivo')}
                        className="px-2 py-1 rounded bg-neutral-900 text-white text-[11px] font-medium hover:bg-neutral-800"
                      >
                        + Efectivo
                      </button>
                      <button
                        type="button"
                        onClick={() => onSettlePending(tx.id, 'nequi')}
                        className="px-2 py-1 rounded bg-white border border-neutral-300 text-neutral-900 text-[11px] font-medium hover:bg-neutral-50"
                      >
                        + Nequi
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onUndo(tx.id)}
                    className="text-xs text-neutral-400 hover:text-red-600 underline cursor-pointer"
                    title="Anular movimiento y devolver al stock"
                  >
                    Anular
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
