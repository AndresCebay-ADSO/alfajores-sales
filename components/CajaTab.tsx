'use client';

import React from 'react';
import {
  PRODUCTS,
  COSTO_CAJA_TOTAL,
  UNIDADES_TOTALES_CAJA,
  PRECIO_UNITARIO,
} from '@/lib/products';
import { Transaction } from '@/types';
import { formatCOP } from '@/lib/format';

interface ProductStat {
  sold: number;
  consumed: number;
  revenue: number;
}

interface CajaTabProps {
  stock: Record<string, number>;
  totalEfectivo: number;
  totalNequi: number;
  totalRecaudado: number;
  totalPendiente: number;
  countEfectivo: number;
  countNequi: number;
  unidadesVendidas: number;
  unidadesConsumidas: number;
  totalStockDisponible: number;
  pendingTransactions: Transaction[];
  porcentajeRecuperado: number;
  inversionRecuperada: boolean;
  balanceInversion: number;
  faltanteInversion: number;
  unidadesParaEquilibrio: number;
  valorStockRestante: number;
  gananciaProyectadaTotal: number;
  statsByProduct: Record<string, ProductStat>;
  copiedReport: boolean;
  onSettlePending: (txId: string, paidMethod: 'efectivo' | 'nequi') => void;
  onUndo: (txId: string) => void;
  onManualStockChange: (productId: string, delta: number) => void;
  onWhatsApp: () => void;
  onCopyReport: () => void;
  onResetInitial: () => void;
}

export function CajaTab({
  stock,
  totalEfectivo,
  totalNequi,
  totalRecaudado,
  totalPendiente,
  countEfectivo,
  countNequi,
  unidadesVendidas,
  unidadesConsumidas,
  totalStockDisponible,
  pendingTransactions,
  porcentajeRecuperado,
  inversionRecuperada,
  balanceInversion,
  faltanteInversion,
  unidadesParaEquilibrio,
  valorStockRestante,
  gananciaProyectadaTotal,
  statsByProduct,
  copiedReport,
  onSettlePending,
  onUndo,
  onManualStockChange,
  onWhatsApp,
  onCopyReport,
  onResetInitial,
}: CajaTabProps) {
  return (
    <section className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 tracking-tight">
            Cuadre de Caja e Inventario
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Control de ingresos, cuentas por cobrar, retorno de inversión ({formatCOP(COSTO_CAJA_TOTAL)}) y stock.
          </p>
        </div>
        <span className="inline-flex items-center self-start sm:self-auto px-2.5 py-1 rounded-full text-xs font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
          Caja de {UNIDADES_TOTALES_CAJA} unidades
        </span>
      </div>

      {/* Strip de métricas de dinero */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 block">
            Efectivo
          </span>
          <span className="text-2xl font-bold text-neutral-900 mt-1 block">
            {formatCOP(totalEfectivo)}
          </span>
          <span className="text-[11px] text-neutral-400 mt-0.5 block">
            En caja física · {countEfectivo} {countEfectivo === 1 ? 'cobro' : 'cobros'}
          </span>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 block">
            Nequi
          </span>
          <span className="text-2xl font-bold text-neutral-900 mt-1 block">
            {formatCOP(totalNequi)}
          </span>
          <span className="text-[11px] text-neutral-400 mt-0.5 block">
            Transferencias · {countNequi} {countNequi === 1 ? 'cobro' : 'cobros'}
          </span>
        </div>

        <div className="bg-neutral-900 text-white rounded-xl p-4 shadow-sm">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-400 block">
            Total Recaudado
          </span>
          <span className="text-2xl font-bold text-white mt-1 block">
            {formatCOP(totalRecaudado)}
          </span>
          <span className="text-[11px] text-neutral-400 mt-0.5 block">
            {unidadesVendidas} alfajores salidos
            {totalPendiente > 0 ? ` (+${formatCOP(totalPendiente)} por cobrar)` : ''}
          </span>
        </div>
      </div>

      {/* CUENTAS POR COBRAR (FIADOS PENDIENTES) */}
      {pendingTransactions.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                <span>⏳ Cuentas por Cobrar ({pendingTransactions.length})</span>
              </h3>
              <p className="text-xs text-amber-800">
                Cuando te paguen, toca Efectivo o Nequi para sumarlo a la caja inmediatamente.
              </p>
            </div>
            <span className="text-base font-bold text-amber-950">
              {formatCOP(totalPendiente)}
            </span>
          </div>

          <div className="space-y-2">
            {pendingTransactions.map((tx) => (
              <div
                key={tx.id}
                className="bg-white border border-amber-200/80 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-xs">
                      {tx.debtorName || 'Por cobrar'}
                    </span>
                    <strong className="text-neutral-900 text-sm">
                      {formatCOP(tx.amount)}
                    </strong>
                  </div>
                  <p className="text-neutral-600 mt-1">
                    {tx.productName} ·{' '}
                    <span className="text-neutral-400">
                      {new Date(tx.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSettlePending(tx.id, 'efectivo')}
                    className="px-2.5 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs transition-colors"
                  >
                    Cobrar Efectivo
                  </button>
                  <button
                    type="button"
                    onClick={() => onSettlePending(tx.id, 'nequi')}
                    className="px-2.5 py-1.5 rounded-md bg-white hover:bg-neutral-50 text-neutral-900 border border-neutral-300 font-medium text-xs transition-colors"
                  >
                    Cobrar Nequi
                  </button>
                  <button
                    type="button"
                    onClick={() => onUndo(tx.id)}
                    className="px-2 py-1.5 text-neutral-400 hover:text-red-600 underline text-xs"
                  >
                    Anular
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tarjeta de Retorno de Inversión y Ganancia */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-neutral-900 block">
              Retorno de Inversión (Costo caja: {formatCOP(COSTO_CAJA_TOTAL)})
            </span>
            <span className="text-xs text-neutral-500">
              {inversionRecuperada
                ? '¡Inversión recuperada al 100%! Todo ingreso adicional es ganancia neta.'
                : `Faltan ${formatCOP(faltanteInversion)} (~${unidadesParaEquilibrio} alfajores de ${formatCOP(PRECIO_UNITARIO)}) para librar la caja.`}
            </span>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              inversionRecuperada
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-neutral-100 text-neutral-700'
            }`}
          >
            {porcentajeRecuperado}%
          </span>
        </div>

        {/* Barra de progreso */}
        <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              inversionRecuperada ? 'bg-emerald-600' : 'bg-neutral-900'
            }`}
            style={{ width: `${porcentajeRecuperado}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-neutral-100 text-xs">
          <div>
            <span className="text-neutral-500 block">Balance en caja</span>
            <strong
              className={`font-semibold text-sm ${
                inversionRecuperada ? 'text-emerald-700' : 'text-neutral-900'
              }`}
            >
              {inversionRecuperada
                ? `+${formatCOP(balanceInversion)}`
                : `-${formatCOP(faltanteInversion)}`}
            </strong>
          </div>
          <div>
            <span className="text-neutral-500 block">Stock por vender</span>
            <strong className="text-neutral-900 font-semibold text-sm">
              {formatCOP(valorStockRestante)}
            </strong>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="text-neutral-500 block">Ganancia proyectada</span>
            <strong
              className={`font-semibold text-sm ${
                gananciaProyectadaTotal >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {gananciaProyectadaTotal >= 0
                ? `+${formatCOP(gananciaProyectadaTotal)}`
                : formatCOP(gananciaProyectadaTotal)}
            </strong>
          </div>
        </div>
      </div>

      {/* Métricas globales de inventario */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-4 text-xs">
        <div>
          <span className="text-neutral-500 block">Inventario inicial</span>
          <strong className="text-neutral-900 font-semibold text-sm">
            {UNIDADES_TOTALES_CAJA} unidades
          </strong>
        </div>
        <div>
          <span className="text-neutral-500 block">Vendidos / Fiados</span>
          <strong className="text-neutral-900 font-semibold text-sm">
            {unidadesVendidas} unidades
          </strong>
        </div>
        <div>
          <span className="text-neutral-500 block">Consumo interno</span>
          <strong className="text-neutral-900 font-semibold text-sm">
            {unidadesConsumidas} unidades
          </strong>
        </div>
        <div>
          <span className="text-neutral-500 block">Disponibles</span>
          <strong className="text-neutral-900 font-semibold text-sm">
            {totalStockDisponible} unidades
          </strong>
        </div>
      </div>

      {/* Desglose y ajuste manual por sabor */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900">
              Inventario y Ventas por Sabor
            </h3>
            <p className="text-xs text-neutral-500">
              Ajusta las unidades disponibles con los botones (-) y (+) si necesitas corregir stock.
            </p>
          </div>
        </div>

        <div className="divide-y divide-neutral-100">
          {PRODUCTS.map((product) => {
            const available = stock[product.id] ?? 0;
            const pStats = statsByProduct[product.id] || {
              sold: 0,
              consumed: 0,
              revenue: 0,
            };

            return (
              <div
                key={product.id}
                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                      {pStats.sold} salidos ({formatCOP(pStats.revenue)} cobrados) ·{' '}
                      {pStats.consumed} consumo
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xs text-neutral-500 sm:hidden">
                    Stock disponible:
                  </span>
                  <div className="inline-flex items-center gap-2 bg-neutral-50 border border-neutral-200 rounded-lg px-2 py-1">
                    <button
                      type="button"
                      onClick={() => onManualStockChange(product.id, -1)}
                      disabled={available <= 0}
                      className="w-6 h-6 rounded bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 flex items-center justify-center text-sm font-semibold"
                      aria-label={`Disminuir stock de ${product.name}`}
                    >
                      −
                    </button>
                    <span className="w-16 text-center text-xs font-semibold text-neutral-900">
                      {available} disp.
                    </span>
                    <button
                      type="button"
                      onClick={() => onManualStockChange(product.id, 1)}
                      className="w-6 h-6 rounded bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 flex items-center justify-center text-sm font-semibold"
                      aria-label={`Aumentar stock de ${product.name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Acciones */}
      <div className="space-y-2.5 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onWhatsApp}
            className="w-full h-11 bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>Compartir reporte por WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={onCopyReport}
            className="w-full h-11 bg-white hover:bg-neutral-50 text-neutral-900 border border-neutral-200 font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{copiedReport ? '✓ Reporte copiado' : 'Copiar reporte de texto'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onResetInitial}
          className="w-full text-center text-xs text-neutral-400 hover:text-red-600 py-1.5 transition-colors cursor-pointer"
        >
          Restaurar inventario inicial (10 por sabor) y reiniciar caja
        </button>
      </div>
    </section>
  );
}
