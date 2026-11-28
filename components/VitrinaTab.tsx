'use client';

import React from 'react';
import {
  PRODUCTS,
  PRECIO_UNITARIO,
  PRECIO_PROMO,
  PRECIO_COMBO_3,
  ProductItem,
} from '@/lib/products';
import { PaymentMethod, MainTab } from '@/types';
import { formatCOP } from '@/lib/format';

interface VitrinaTabProps {
  stock: Record<string, number>;
  totalStockDisponible: number;
  totalEfectivo: number;
  totalNequi: number;
  totalPendiente: number;
  isPromoMode: boolean;
  onTogglePromoMode: (promo: boolean) => void;
  onOpenComboModal: () => void;
  onRegisterSale: (product: ProductItem, method: PaymentMethod) => void;
  onOpenPendingSingle: (product: ProductItem) => void;
  onSelectTab: (tab: MainTab) => void;
  recentActionKey: string | null;
}

export function VitrinaTab({
  stock,
  totalStockDisponible,
  totalEfectivo,
  totalNequi,
  totalPendiente,
  isPromoMode,
  onTogglePromoMode,
  onOpenComboModal,
  onRegisterSale,
  onOpenPendingSingle,
  onSelectTab,
  recentActionKey,
}: VitrinaTabProps) {
  return (
    <>
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
        <div>
          <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
            Vitrina · Punto de Venta
          </p>
          <p className="text-sm text-neutral-600 mt-0.5">
            Toca el método de pago para descontar del inventario al instante
          </p>
          {/* Subresumen en móvil */}
          <div className="flex flex-wrap sm:hidden items-center gap-x-3 gap-y-1 text-xs text-neutral-500 font-medium mt-2">
            <span>
              Efectivo:{' '}
              <strong className="text-neutral-900">{formatCOP(totalEfectivo)}</strong>
            </span>
            <span className="text-neutral-300">·</span>
            <span>
              Nequi: <strong className="text-neutral-900">{formatCOP(totalNequi)}</strong>
            </span>
            {totalPendiente > 0 && (
              <>
                <span className="text-neutral-300">·</span>
                <button
                  type="button"
                  onClick={() => onSelectTab('caja')}
                  className="text-amber-700 underline font-semibold"
                >
                  Por cobrar: {formatCOP(totalPendiente)}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Controles de Tarifa (Normal / Promo) y Combo 3x$10.000 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-neutral-100 p-1 rounded-lg border border-neutral-200 text-xs">
            <button
              type="button"
              onClick={() => onTogglePromoMode(false)}
              className={`px-2.5 py-1.5 rounded-md font-medium transition-all ${
                !isPromoMode
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              Normal {formatCOP(PRECIO_UNITARIO)}
            </button>
            <button
              type="button"
              onClick={() => onTogglePromoMode(true)}
              className={`px-2.5 py-1.5 rounded-md font-medium transition-all ${
                isPromoMode
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              Promo {formatCOP(PRECIO_PROMO)}
            </button>
          </div>

          <button
            type="button"
            disabled={totalStockDisponible < 3}
            onClick={onOpenComboModal}
            className="h-8 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-400 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <span>🍪 Combo 3 × {formatCOP(PRECIO_COMBO_3)}</span>
          </button>
        </div>
      </div>

      {/* Grid Minimalista de los 3 sabores */}
      <section id="product-grid" className="minimal-grid">
        {PRODUCTS.map((product) => {
          const available = stock[product.id] ?? 0;
          const isOut = available <= 0;
          const isLow = available > 0 && available <= 3;
          const displayPrice = isPromoMode ? product.promoPrice : product.price;

          const cashJustClicked = recentActionKey === `${product.id}-efectivo`;
          const nequiJustClicked = recentActionKey === `${product.id}-nequi`;
          const pendingJustClicked = recentActionKey === `${product.id}-pendiente`;
          const consumedJustClicked = recentActionKey === `${product.id}-consumido`;

          return (
            <article key={product.id} className="item-card">
              {/* Foto fija */}
              <div className="item-photo-wrap">
                <img
                  src={product.image}
                  alt={product.name}
                  loading="lazy"
                  draggable={false}
                  className="item-photo select-none"
                />

                <span
                  className={`stock-badge-live ${
                    isOut
                      ? '!text-red-700 !border-red-200 !bg-red-50/95'
                      : isLow
                      ? '!text-amber-800 !border-amber-200 !bg-amber-50/95'
                      : ''
                  }`}
                >
                  {isOut
                    ? 'Agotado'
                    : isLow
                    ? `¡Últimos ${available}!`
                    : `${available} disponibles`}
                </span>
              </div>

              {/* Metadata */}
              <div className="item-info">
                <h2 className="item-name">{product.name}</h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="item-price">{formatCOP(displayPrice)}</p>
                  {isPromoMode && (
                    <>
                      <span className="text-xs text-neutral-400 line-through">
                        {formatCOP(product.price)}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Promo
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Acciones principales de venta: Efectivo y Nequi */}
              <div className="card-action-grid">
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => onRegisterSale(product, 'efectivo')}
                  className={`btn-pay-cash ${
                    cashJustClicked ? '!bg-emerald-600 !border-emerald-600 !text-white' : ''
                  }`}
                >
                  {cashJustClicked ? (
                    <span>✓ Efectivo</span>
                  ) : (
                    <>
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="shrink-0"
                        aria-hidden="true"
                      >
                        <rect width="20" height="12" x="2" y="6" rx="2" />
                        <circle cx="12" cy="12" r="2" />
                        <path d="M6 12h.01M18 12h.01" />
                      </svg>
                      <span>Efectivo</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => onRegisterSale(product, 'nequi')}
                  className={`btn-pay-nequi ${
                    nequiJustClicked
                      ? '!bg-emerald-600 !border-emerald-600 !text-white'
                      : ''
                  }`}
                >
                  {nequiJustClicked ? (
                    <span>✓ Nequi</span>
                  ) : (
                    <>
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="shrink-0"
                        aria-hidden="true"
                      >
                        <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                        <path d="M12 18h.01" />
                      </svg>
                      <span>Nequi</span>
                    </>
                  )}
                </button>
              </div>

              {/* Acciones secundarias: Por cobrar (Fiado) y Consumo interno */}
              <div className="mt-1.5 flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => onOpenPendingSingle(product)}
                  className={`flex-1 h-7 rounded-md text-xs font-medium transition-colors ${
                    pendingJustClicked
                      ? 'bg-amber-100 text-amber-800'
                      : 'text-amber-700 hover:bg-amber-50'
                  } disabled:opacity-30 disabled:cursor-not-allowed`}
                >
                  {pendingJustClicked ? '✓ Anotado' : '⏳ Por cobrar'}
                </button>

                <span className="text-neutral-200 text-xs select-none">|</span>

                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => onRegisterSale(product, 'consumido')}
                  className={`flex-1 h-7 rounded-md text-xs transition-colors ${
                    consumedJustClicked
                      ? 'bg-neutral-100 text-neutral-900 font-medium'
                      : 'text-neutral-400 hover:text-neutral-700 hover:bg-neutral-50'
                  } disabled:opacity-30 disabled:cursor-not-allowed`}
                >
                  {consumedJustClicked ? '✓ Registrado' : 'Consumo interno'}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
