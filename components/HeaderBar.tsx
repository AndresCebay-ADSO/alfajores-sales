'use client';

import React from 'react';
import { MainTab } from '@/types';
import { formatCOP } from '@/lib/format';

interface HeaderBarProps {
  totalStockDisponible: number;
  dbConnected: boolean;
  isUnlocked: boolean;
  onToggleLockClick: () => void;
  totalEfectivo: number;
  totalNequi: number;
  totalPendiente: number;
  totalRecaudado: number;
  pendingCount: number;
  transactionsCount: number;
  currentTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

export function HeaderBar({
  totalStockDisponible,
  dbConnected,
  isUnlocked,
  onToggleLockClick,
  totalEfectivo,
  totalNequi,
  totalPendiente,
  totalRecaudado,
  pendingCount,
  transactionsCount,
  currentTab,
  onSelectTab,
}: HeaderBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <div className="title-group">
          <img
            src="/logo.jpeg"
            alt="Diletoo"
            draggable={false}
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '999px',
              objectFit: 'cover',
              border: '1px solid var(--border)',
            }}
          />
          <h1 className="page-title">Diletoo</h1>
          <span className="subtle-count" id="items-counter">
            {totalStockDisponible} disp.
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
              dbConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-neutral-100 text-neutral-500 border-neutral-200'
            }`}
            title={
              dbConnected
                ? 'Sincronizado en tiempo real con Supabase'
                : 'Guardando localmente en este dispositivo'
            }
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                dbConnected ? 'bg-emerald-500' : 'bg-neutral-400'
              }`}
            />
            {dbConnected ? 'Nube' : 'Local'}
          </span>

          <button
            type="button"
            onClick={onToggleLockClick}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
              isUnlocked
                ? 'bg-neutral-100 text-neutral-700 border-neutral-200 hover:bg-neutral-200'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
            title={
              isUnlocked
                ? 'Modo vendedor activo (toca para bloquear con PIN)'
                : 'Modo lectura (toca para desbloquear con PIN)'
            }
          >
            <span>{isUnlocked ? '🔓' : '🔒'}</span>
          </button>
        </div>

        <div className="top-controls flex items-center gap-2">
          {/* Resumen discreto en desktop */}
          <div className="hidden sm:flex items-center gap-3 text-xs text-neutral-500 font-medium mr-2">
            <span>
              Efectivo:{' '}
              <strong className="text-neutral-900 font-semibold">
                {formatCOP(totalEfectivo)}
              </strong>
            </span>
            <span className="text-neutral-300">·</span>
            <span>
              Nequi:{' '}
              <strong className="text-neutral-900 font-semibold">
                {formatCOP(totalNequi)}
              </strong>
            </span>
            {totalPendiente > 0 && (
              <>
                <span className="text-neutral-300">·</span>
                <span className="text-amber-700">
                  Por cobrar:{' '}
                  <strong className="font-semibold">{formatCOP(totalPendiente)}</strong>
                </span>
              </>
            )}
          </div>

          {/* Selector Segmentado: Vitrina / Caja / Historial */}
          <div className="segmented-switch" role="tablist">
            <button
              type="button"
              onClick={() => onSelectTab('vitrina')}
              className={`seg-btn ${currentTab === 'vitrina' ? 'active' : ''}`}
              role="tab"
            >
              Vitrina
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('caja')}
              className={`seg-btn ${currentTab === 'caja' ? 'active' : ''}`}
              role="tab"
            >
              Caja <span className="seg-num">{formatCOP(totalRecaudado)}</span>
              {pendingCount > 0 && (
                <span
                  className="ml-1 w-2 h-2 rounded-full bg-amber-500 inline-block"
                  title="Cuentas por cobrar pendientes"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('historial')}
              className={`seg-btn ${currentTab === 'historial' ? 'active' : ''}`}
              role="tab"
            >
              Historial <span className="seg-num">{transactionsCount}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
