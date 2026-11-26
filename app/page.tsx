'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  PRODUCTS, 
  CATEGORIES, 
  COSTO_CAJA_TOTAL, 
  UNIDADES_TOTALES_CAJA, 
  ProductItem 
} from '@/lib/products';

type PaymentMethod = 'efectivo' | 'nequi' | 'consumido';
type MainTab = 'vitrina' | 'caja' | 'historial';

interface Transaction {
  id: string;
  productId: string;
  productName: string;
  amount: number;
  method: PaymentMethod;
  timestamp: number;
}

const STORAGE_KEY_STOCK = 'diletoo_stock_v3';
const STORAGE_KEY_TRANSACTIONS = 'diletoo_transactions_v3';

function formatCOP(value?: number): string {
  if (value === undefined || value === null || isNaN(value)) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCategoryName(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export default function DiletooSalesPage() {
  const [mounted, setMounted] = useState(false);
  const [currentTab, setCurrentTab] = useState<MainTab>('vitrina');
  const [currentCategory, setCurrentCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Stock inicial de 10 unidades por sabor (30 total)
  const [stock, setStock] = useState<Record<string, number>>(() => {
    return PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {});
  });

  // Historial de transacciones
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Modal de detalle
  const [activeModalProduct, setActiveModalProduct] = useState<ProductItem | null>(null);
  const [activeThumbIdx, setActiveThumbIdx] = useState<number>(0);

  // Toast para deshacer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastTxId, setLastTxId] = useState<string | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Carga de LocalStorage
  useEffect(() => {
    setMounted(true);
    try {
      const savedStock = localStorage.getItem(STORAGE_KEY_STOCK);
      const savedTx = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
      if (savedStock) setStock(JSON.parse(savedStock));
      if (savedTx) setTransactions(JSON.parse(savedTx));
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Guardado en LocalStorage
  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem(STORAGE_KEY_STOCK, JSON.stringify(stock));
        localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
      } catch (e) {
        console.error(e);
      }
    }
  }, [stock, transactions, mounted]);

  // Cálculos contables
  const totalEfectivo = useMemo(() => {
    return transactions
      .filter((t) => t.method === 'efectivo')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const totalNequi = useMemo(() => {
    return transactions
      .filter((t) => t.method === 'nequi')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const totalRecaudado = totalEfectivo + totalNequi;

  const unidadesVendidas = useMemo(() => {
    return transactions.filter((t) => t.method !== 'consumido').length;
  }, [transactions]);

  const unidadesConsumidas = useMemo(() => {
    return transactions.filter((t) => t.method === 'consumido').length;
  }, [transactions]);

  const totalStockDisponible = useMemo(() => {
    return Object.values(stock).reduce((sum, val) => sum + val, 0);
  }, [stock]);

  // Registrar transacción
  const handleRegister = (product: ProductItem, method: PaymentMethod) => {
    const available = stock[product.id] ?? 0;
    if (available <= 0) {
      alert(`El sabor ${product.name} se encuentra agotado.`);
      return;
    }

    const amount = method === 'consumido' ? 0 : product.price;

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      productId: product.id,
      productName: product.name,
      amount,
      method,
      timestamp: Date.now(),
    };

    setStock((prev) => ({
      ...prev,
      [product.id]: prev[product.id] - 1,
    }));

    setTransactions((prev) => [...prev, newTx]);
    setLastTxId(newTx.id);

    const methodDesc = 
      method === 'efectivo' ? 'en efectivo' : 
      method === 'nequi' ? 'por Nequi' : 'como consumo interno';
    triggerToast(`${product.name} registrado ${methodDesc}`);

    if (activeModalProduct) {
      setActiveModalProduct(null);
    }
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4500);
  };

  const handleUndo = (txIdToUndo?: string) => {
    const idToRevert = txIdToUndo || lastTxId;
    if (!idToRevert) return;

    const tx = transactions.find((t) => t.id === idToRevert);
    if (!tx) return;

    setStock((prev) => ({
      ...prev,
      [tx.productId]: (prev[tx.productId] || 0) + 1,
    }));

    setTransactions((prev) => prev.filter((t) => t.id !== idToRevert));
    setToastMsg(null);
    setLastTxId(null);
  };

  const handleResetInitial = () => {
    if (window.confirm("¿Restaurar inventario a 10 unidades por sabor y reiniciar caja?")) {
      setStock(PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {}));
      setTransactions([]);
      setToastMsg(null);
    }
  };

  const handleWhatsApp = () => {
    const breakdownStock = PRODUCTS.map(
      (p) => `• ${p.name}: ${stock[p.id] ?? 0} disponibles`
    ).join('\n');

    const msg = `Reporte de ventas Diletoo:\n\n` +
      `Efectivo en caja: ${formatCOP(totalEfectivo)}\n` +
      `Nequi: ${formatCOP(totalNequi)}\n` +
      `Total recaudado: ${formatCOP(totalRecaudado)}\n\n` +
      `Unidades vendidas: ${unidadesVendidas}\n` +
      `Consumo interno: ${unidadesConsumidas}\n\n` +
      `Inventario disponible (${totalStockDisponible} de 30):\n${breakdownStock}`;

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const filteredProducts = useMemo(() => {
    return PRODUCTS.filter((p) => {
      const matchesCat =
        currentCategory === 'Todos' ||
        p.category.toLowerCase() === currentCategory.toLowerCase();
      const cleanSearch = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !cleanSearch ||
        p.name.toLowerCase().includes(cleanSearch) ||
        p.notes.toLowerCase().includes(cleanSearch) ||
        p.tags.some((t) => t.includes(cleanSearch));
      return matchesCat && matchesSearch;
    });
  }, [currentCategory, searchQuery]);

  return (
    <div className="minimal-page">
      {/* CABECERA ULTRA LIMPIA */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="title-group">
            <img 
              src="/logo.jpeg" 
              alt="Diletoo" 
              style={{ width: '28px', height: '28px', borderRadius: '999px', objectFit: 'cover', border: '1px solid var(--border)' }} 
            />
            <h1 className="page-title">Diletoo</h1>
            <span className="subtle-count" id="items-counter">{totalStockDisponible} disponibles</span>
          </div>

          <div className="top-controls flex items-center gap-2">
            {/* Resumen discreto en desktop */}
            <div className="hidden sm:flex items-center gap-3 text-xs text-neutral-500 font-medium mr-2">
              <span>Efectivo: <strong className="text-neutral-900 font-semibold">{formatCOP(totalEfectivo)}</strong></span>
              <span className="text-neutral-300">·</span>
              <span>Nequi: <strong className="text-neutral-900 font-semibold">{formatCOP(totalNequi)}</strong></span>
            </div>

            {/* Selector Segmentado: Vitrina / Caja / Historial */}
            <div className="segmented-switch" role="tablist">
              <button
                type="button"
                onClick={() => setCurrentTab('vitrina')}
                className={`seg-btn ${currentTab === 'vitrina' ? 'active' : ''}`}
                role="tab"
              >
                Vitrina
              </button>
              <button
                type="button"
                onClick={() => setCurrentTab('caja')}
                className={`seg-btn ${currentTab === 'caja' ? 'active' : ''}`}
                role="tab"
              >
                Caja <span className="seg-num">{formatCOP(totalRecaudado)}</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentTab('historial')}
                className={`seg-btn ${currentTab === 'historial' ? 'active' : ''}`}
                role="tab"
              >
                Historial <span className="seg-num">{transactions.length}</span>
              </button>
            </div>
          </div>
        </div>

        {/* BUSCADOR Y PASTILLAS DE CATEGORÍA */}
        <div className="filter-bar">
          <div className="search-box">
            <svg className="search-svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="search"
              id="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="minimal-search"
              placeholder="Buscar sabor..."
              autoComplete="off"
            />
            {searchQuery && (
              <button 
                type="button" 
                onClick={() => setSearchQuery('')}
                className="clear-btn" 
                aria-label="Limpiar"
              >
                ✕
              </button>
            )}
          </div>

          <nav className="pills-nav" id="category-strip" aria-label="Categorías">
            {CATEGORIES.map((cat) => {
              const isActive = currentCategory === cat.id;
              const label = formatCategoryName(cat.label);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCurrentCategory(cat.id)}
                  className={`cat-pill ${isActive ? 'active' : ''}`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="content-area">
        {/* PESTAÑA 1: VITRINA */}
        {currentTab === 'vitrina' && (
          <>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200">
              <div>
                <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
                  Vitrina
                </p>
                <p className="text-sm text-neutral-600 mt-0.5">
                  Registra ventas directas o consumo de cortesía
                </p>
              </div>

              {/* Subresumen en móvil */}
              <div className="flex sm:hidden items-center gap-3 text-xs text-neutral-500 font-medium">
                <span>Efectivo: <strong className="text-neutral-900">{formatCOP(totalEfectivo)}</strong></span>
                <span className="text-neutral-300">·</span>
                <span>Nequi: <strong className="text-neutral-900">{formatCOP(totalNequi)}</strong></span>
              </div>
            </div>

            {/* Grid Minimalista */}
            <section id="product-grid" className="minimal-grid">
              {filteredProducts.map((product) => {
                const available = stock[product.id] ?? 0;
                const isOut = available <= 0;
                const gallery = product.images && product.images.length > 0 ? product.images : [product.image];
                const hasMultiple = gallery.length > 1;

                return (
                  <article key={product.id} className="item-card">
                    {/* Foto con modal */}
                    <div 
                      className="item-photo-wrap"
                      onClick={() => {
                        setActiveModalProduct(product);
                        setActiveThumbIdx(0);
                      }}
                      title="Ver detalles"
                    >
                      <div className="item-carousel">
                        {gallery.map((src, idx) => (
                          <div key={idx} className="item-slide">
                            <img
                              src={src}
                              alt={`${product.name} - foto ${idx + 1}`}
                              loading="lazy"
                              className="item-photo"
                            />
                          </div>
                        ))}
                      </div>

                      {hasMultiple && (
                        <div className="card-dots" aria-hidden="true">
                          {gallery.map((_, i) => (
                            <span key={i} className={`card-dot ${i === 0 ? 'active' : ''}`}></span>
                          ))}
                        </div>
                      )}

                      <span className={`stock-badge-live ${isOut ? 'text-red-700 border-red-200' : ''}`}>
                        {isOut ? 'Agotado' : `${available} disponibles`}
                      </span>
                    </div>

                    {/* Metadata */}
                    <div 
                      className="item-info"
                      onClick={() => {
                        setActiveModalProduct(product);
                        setActiveThumbIdx(0);
                      }}
                    >
                      <h2 className="item-name">{product.name}</h2>
                      <p className="item-meta">{product.notes}</p>
                      <p className="item-price">{formatCOP(product.price)}</p>
                    </div>

                    {/* Acciones de venta */}
                    <div className="card-action-grid">
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'efectivo')}
                        className="btn-pay-cash"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                          <rect width="20" height="12" x="2" y="6" rx="2"/>
                          <circle cx="12" cy="12" r="2"/>
                          <path d="M6 12h.01M18 12h.01"/>
                        </svg>
                        <span>Efectivo</span>
                      </button>
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'nequi')}
                        className="btn-pay-nequi"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                          <rect width="14" height="20" x="5" y="2" rx="2" ry="2"/>
                          <path d="M12 18h.01"/>
                        </svg>
                        <span>Nequi</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => handleRegister(product, 'consumido')}
                      className="btn-consume-subtle"
                    >
                      Consumo interno
                    </button>
                  </article>
                );
              })}
            </section>
          </>
        )}

        {/* PESTAÑA 2: CUADRE DE CAJA */}
        {currentTab === 'caja' && (
          <section className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Cuadre de Caja</h2>
              <p className="text-xs text-neutral-500 mt-1">
                Totales separados por método de pago para cuadrar cuentas.
              </p>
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
                  En caja física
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
                  Transferencias directas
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
                  {unidadesVendidas} alfajores vendidos
                </span>
              </div>
            </div>

            {/* Métricas de inventario */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-4 text-xs">
              <div>
                <span className="text-neutral-500 block">Inventario inicial</span>
                <strong className="text-neutral-900 font-semibold text-sm">30 unidades</strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Vendidos</span>
                <strong className="text-neutral-900 font-semibold text-sm">{unidadesVendidas} unidades</strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Consumo interno</span>
                <strong className="text-neutral-900 font-semibold text-sm">{unidadesConsumidas} unidades</strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Disponibles</span>
                <strong className="text-neutral-900 font-semibold text-sm">{totalStockDisponible} unidades</strong>
              </div>
            </div>

            {/* Acciones */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={handleWhatsApp}
                className="w-full h-11 bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-sm rounded-lg flex items-center justify-center transition-colors cursor-pointer"
              >
                Compartir reporte por WhatsApp
              </button>

              <button
                type="button"
                onClick={handleResetInitial}
                className="w-full text-center text-xs text-neutral-400 hover:text-neutral-600 py-1 transition-colors cursor-pointer"
              >
                Restaurar inventario inicial (10 por sabor)
              </button>
            </div>
          </section>
        )}

        {/* PESTAÑA 3: HISTORIAL */}
        {currentTab === 'historial' && (
          <section className="max-w-2xl mx-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Historial</h2>
                <p className="text-xs text-neutral-500">Registro cronológico de movimientos.</p>
              </div>
              <span className="text-xs font-medium text-neutral-400">{transactions.length} registros</span>
            </div>

            {transactions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-neutral-200 rounded-xl">
                <p className="text-sm text-neutral-500">Aún no hay movimientos registrados.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {transactions.slice().reverse().map((tx) => {
                  const isConsumed = tx.method === 'consumido';
                  const isCash = tx.method === 'efectivo';

                  return (
                    <div 
                      key={tx.id} 
                      className="bg-white border border-neutral-200 rounded-lg p-3 flex items-center justify-between text-xs shadow-xs"
                    >
                      <div>
                        <strong className="font-semibold text-neutral-900 block text-sm">{tx.productName}</strong>
                        <span className="text-[11px] text-neutral-500 font-medium">
                          {isConsumed ? 'Consumo interno' : isCash ? 'Efectivo' : 'Nequi'} · {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-sm text-neutral-900">
                          {isConsumed ? '$ 0' : formatCOP(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUndo(tx.id)}
                          className="text-xs text-neutral-400 hover:text-red-600 underline cursor-pointer"
                          title="Anular movimiento"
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
        )}
      </main>

      {/* TOAST DE CONFIRMACIÓN */}
      {toastMsg && (
        <div id="undo-toast" className="minimal-toast" role="status">
          <span id="toast-msg">{toastMsg}</span>
          <button type="button" onClick={() => handleUndo()} className="toast-undo">
            Deshacer
          </button>
        </div>
      )}

      {/* MODAL / SHEET DE DETALLE */}
      {activeModalProduct && (
        <div 
          id="detail-modal" 
          className="backdrop" 
          onClick={() => setActiveModalProduct(null)}
        >
          <div 
            className="sheet" 
            role="dialog" 
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div 
              className="sheet-drag" 
              onClick={() => setActiveModalProduct(null)}
            >
              <span></span>
            </div>

            <div className="sheet-media">
              <div className="sheet-carousel">
                <div className="sheet-slide">
                  <img 
                    src={activeModalProduct.images[activeThumbIdx] || activeModalProduct.image} 
                    alt={activeModalProduct.name} 
                  />
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setActiveModalProduct(null)}
                className="sheet-close-circle" 
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            {activeModalProduct.images.length > 1 && (
              <div className="sheet-thumbs">
                {activeModalProduct.images.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveThumbIdx(idx)}
                    className={`thumb-btn ${idx === activeThumbIdx ? 'active' : ''}`}
                  >
                    <img src={src} alt={`Miniatura ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}

            <div className="sheet-body">
              <div className="sheet-head">
                <div>
                  <p className="sheet-cat">Diletoo</p>
                  <h2 className="sheet-name">{activeModalProduct.name}</h2>
                </div>
                <p className="sheet-price">{formatCOP(activeModalProduct.price)}</p>
              </div>

              <div className="sheet-meta-list">
                <div className="meta-row">
                  <span>Disponibles</span>
                  <strong>{stock[activeModalProduct.id] ?? 0} unidades</strong>
                </div>
                <div className="meta-row">
                  <span>Detalle</span>
                  <strong>{activeModalProduct.colorway}</strong>
                </div>
              </div>

              <div className="sheet-note-box">
                <p>{activeModalProduct.notes}</p>
              </div>

              {/* Botones dentro del modal */}
              <div className="space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                    onClick={() => handleRegister(activeModalProduct, 'efectivo')}
                    className="btn-pay-cash"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                      <rect width="20" height="12" x="2" y="6" rx="2"/>
                      <circle cx="12" cy="12" r="2"/>
                      <path d="M6 12h.01M18 12h.01"/>
                    </svg>
                    <span>Efectivo</span>
                  </button>
                  <button
                    type="button"
                    disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                    onClick={() => handleRegister(activeModalProduct, 'nequi')}
                    className="btn-pay-nequi"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                      <rect width="14" height="20" x="5" y="2" rx="2" ry="2"/>
                      <path d="M12 18h.01"/>
                    </svg>
                    <span>Nequi</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                  onClick={() => handleRegister(activeModalProduct, 'consumido')}
                  className="btn-consume-subtle"
                >
                  Registrar consumo interno
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
