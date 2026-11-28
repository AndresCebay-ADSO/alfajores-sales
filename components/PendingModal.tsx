'use client';

import React from 'react';
import { PRECIO_COMBO_3, ProductItem } from '@/lib/products';
import { formatCOP } from '@/lib/format';

export interface PendingDraft {
  type: 'single' | 'combo';
  product?: ProductItem;
}

interface PendingModalProps {
  pendingDraft: PendingDraft | null;
  debtorInput: string;
  recentDebtorNames: string[];
  onChangeDebtorInput: (val: string) => void;
  onConfirm: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function PendingModal({
  pendingDraft,
  debtorInput,
  recentDebtorNames,
  onChangeDebtorInput,
  onConfirm,
  onClose,
}: PendingModalProps) {
  if (!pendingDraft) return null;

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-drag" onClick={onClose}>
          <span></span>
        </div>

        <form onSubmit={onConfirm} className="sheet-body">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                ⏳ Cuenta por Cobrar
              </p>
              <h2 className="text-lg font-bold text-neutral-900">
                {pendingDraft.type === 'single' && pendingDraft.product
                  ? pendingDraft.product.name
                  : `Combo 3 × ${formatCOP(PRECIO_COMBO_3)}`}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Se descontará del inventario y quedará pendiente en Caja hasta que te paguen.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center text-xs"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="debtor-name-input"
              className="text-xs font-semibold text-neutral-700 block"
            >
              ¿A nombre de quién lo anotamos?
            </label>
            <input
              id="debtor-name-input"
              type="text"
              autoFocus
              value={debtorInput}
              onChange={(e) => onChangeDebtorInput(e.target.value)}
              placeholder="Ej: Carlos, Laura, Oficina..."
              className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-neutral-900"
            />

            {recentDebtorNames.length > 0 && (
              <div className="pt-1">
                <span className="text-[11px] text-neutral-400 block mb-1.5">
                  Nombres recientes (toca para elegir):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {recentDebtorNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onChangeDebtorInput(name)}
                      className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                        debtorInput === name
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-neutral-200 text-neutral-600 text-xs font-medium hover:bg-neutral-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
            >
              Guardar por cobrar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
