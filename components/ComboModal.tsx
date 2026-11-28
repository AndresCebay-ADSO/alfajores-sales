'use client';

import React from 'react';
import { PRODUCTS, PRECIO_COMBO_3, ProductItem } from '@/lib/products';
import { formatCOP } from '@/lib/format';

interface ComboModalProps {
  isOpen: boolean;
  stock: Record<string, number>;
  comboSelection: Record<string, number>;
  totalSelectedInCombo: number;
  onClose: () => void;
  onAdjustQty: (product: ProductItem, delta: number) => void;
  onRegisterCombo: (method: 'efectivo' | 'nequi') => void;
  onOpenPendingCombo: () => void;
}

export function ComboModal({
  isOpen,
  stock,
  comboSelection,
  totalSelectedInCombo,
  onClose,
  onAdjustQty,
  onRegisterCombo,
  onOpenPendingCombo,
}: ComboModalProps) {
  if (!isOpen) return null;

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

        <div className="sheet-body">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Promoción Especial
              </p>
              <h2 className="text-lg font-bold text-neutral-900">
                Armar Combo 3 × {formatCOP(PRECIO_COMBO_3)}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Elige 3 alfajores combinando los sabores disponibles.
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

          {/* Indicador de selección */}
          <div className="flex items-center justify-between bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs">
            <span className="text-neutral-600 font-medium">
              Alfajores seleccionados:
            </span>
            <span
              className={`font-bold ${
                totalSelectedInCombo === 3 ? 'text-emerald-700' : 'text-neutral-900'
              }`}
            >
              {totalSelectedInCombo} de 3
            </span>
          </div>

          {/* Lista de sabores para el combo */}
          <div className="divide-y divide-neutral-100 border-t border-b border-neutral-100">
            {PRODUCTS.map((product) => {
              const available = stock[product.id] ?? 0;
              const qty = comboSelection[product.id] || 0;
              const canAdd = totalSelectedInCombo < 3 && qty < available;

              return (
                <div
                  key={product.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={product.image}
                      alt={product.name}
                      draggable={false}
                      className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                    />
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        {product.name}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {available} disponibles
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={qty <= 0}
                      onClick={() => onAdjustQty(product, -1)}
                      className="w-8 h-8 rounded-lg border border-neutral-200 bg-white text-neutral-800 disabled:opacity-35 font-semibold text-sm flex items-center justify-center"
                    >
                      −
                    </button>
                    <span className="w-5 text-center text-sm font-bold text-neutral-900">
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={!canAdd}
                      onClick={() => onAdjustQty(product, 1)}
                      className="w-8 h-8 rounded-lg border border-neutral-200 bg-white text-neutral-800 disabled:opacity-35 font-semibold text-sm flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Botones de pago del combo */}
          <div className="space-y-2 pt-1">
            <p className="text-xs text-center text-neutral-500">
              {totalSelectedInCombo < 3
                ? `Selecciona ${3 - totalSelectedInCombo} más para habilitar el cobro`
                : '¡Combo completo! Elige el método de pago:'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={totalSelectedInCombo !== 3}
                onClick={() => onRegisterCombo('efectivo')}
                className="btn-pay-cash"
              >
                <span>Efectivo ({formatCOP(PRECIO_COMBO_3)})</span>
              </button>
              <button
                type="button"
                disabled={totalSelectedInCombo !== 3}
                onClick={() => onRegisterCombo('nequi')}
                className="btn-pay-nequi"
              >
                <span>Nequi ({formatCOP(PRECIO_COMBO_3)})</span>
              </button>
            </div>
            <button
              type="button"
              disabled={totalSelectedInCombo !== 3}
              onClick={onOpenPendingCombo}
              className="w-full h-9 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 disabled:pointer-events-none text-amber-900 text-xs font-semibold transition-colors"
            >
              ⏳ Anotar Combo por cobrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
