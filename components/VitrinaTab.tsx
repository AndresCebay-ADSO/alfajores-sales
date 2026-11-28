'use client';

import React from 'react';
import { PRODUCTS, ProductItem } from '@/lib/products';
import { PaymentMethod, MainTab } from '@/types';
import { formatCOP } from '@/lib/format';

interface VitrinaTabProps {
  stock: Record<string, number>;
  totalEfectivo: number;
  totalNequi: number;
  totalPendiente: number;
  onRegisterSale: (product: ProductItem, method: PaymentMethod) => void;
  onOpenPendingSingle: (product: ProductItem) => void;
  onSelectTab: (tab: MainTab) => void;
  recentActionKey: string | null;
}

export function VitrinaTab({
  stock,
  totalEfectivo,
  totalNequi,
  totalPendiente,
  onRegisterSale,
  onOpenPendingSingle,
  onSelectTab,
  recentActionKey,
}: VitrinaTabProps) {
  return (
    <>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-200">
        <div>
          <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
            Vitrina · Punto de Venta
          </p>
          <p className="text-sm text-neutral-600 mt-0.5">
            Toca el método de pago para descontar del inventario al instante
          </p>
        </div>

        {/* Subresumen en móvil */}
        <div className="flex flex-wrap sm:hidden items-center gap-x-3 gap-y-1 text-xs text-neutral-500 font-medium">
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

      {/* Grid Minimalista de los 3 sabores */}
      <section id="product-grid" className="minimal-grid">
        {PRODUCTS.map((product) => {
          const available = stock[product.id] ?? 0;
          const isOut = available <= 0;
          const isLow = available > 0 && available <= 3;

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
                <p className="item-price">{formatCOP(product.price)}</p>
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
