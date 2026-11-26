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

const STORAGE_KEY_STOCK = 'diletoo_stock_v2';
const STORAGE_KEY_TRANSACTIONS = 'diletoo_transactions_v2';

function formatCOP(value?: number): string {
  if (value === undefined || value === null || isNaN(value)) return '$0';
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

  // Stock inicial de 10 unidades para cada sabor (30 en total)
  const [stock, setStock] = useState<Record<string, number>>(() => {
    return PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {});
  });

  // Historial de transacciones (Ventas en efectivo, Nequi o consumidos)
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
      console.error("Error al cargar localStorage:", e);
    }
  }, []);

  // Guardado automático en LocalStorage
  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem(STORAGE_KEY_STOCK, JSON.stringify(stock));
        localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
      } catch (e) {
        console.error("Error al guardar localStorage:", e);
      }
    }
  }, [stock, transactions, mounted]);

  // Cálculos contables exactos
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

  // Registrar transacción (Efectivo, Nequi o Consumo)
  const handleRegister = (product: ProductItem, method: PaymentMethod) => {
    const available = stock[product.id] ?? 0;
    if (available <= 0) {
      alert(`¡El sabor ${product.name} ya se agotó!`);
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

    // Descuenta 1 unidad del stock
    setStock((prev) => ({
      ...prev,
      [product.id]: prev[product.id] - 1,
    }));

    setTransactions((prev) => [...prev, newTx]);
    setLastTxId(newTx.id);

    // Mensaje del Toast
    const methodLabel = 
      method === 'efectivo' ? 'en Efectivo' : 
      method === 'nequi' ? 'por Nequi' : 'como Consumido ($0)';
    triggerToast(`${product.name} registrado ${methodLabel}`);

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

  // Deshacer última transacción
  const handleUndo = (txIdToUndo?: string) => {
    const idToRevert = txIdToUndo || lastTxId;
    if (!idToRevert) return;

    const tx = transactions.find((t) => t.id === idToRevert);
    if (!tx) return;

    // Devuelve la unidad al stock
    setStock((prev) => ({
      ...prev,
      [tx.productId]: (prev[tx.productId] || 0) + 1,
    }));

    // Elimina la transacción
    setTransactions((prev) => prev.filter((t) => t.id !== idToRevert));
    setToastMsg(null);
    setLastTxId(null);
  };

  // Reiniciar inventario inicial (30 alfajores)
  const handleResetInitial = () => {
    if (window.confirm("¿Segura de reiniciar la caja a 10 unidades de cada sabor y limpiar ventas?")) {
      setStock(PRODUCTS.reduce((acc, p) => ({ ...acc, [p.id]: p.stockInitial }), {}));
      setTransactions([]);
      setToastMsg(null);
    }
  };

  // Generar reporte WhatsApp desglosado
  const handleWhatsApp = () => {
    const breakdownStock = PRODUCTS.map(
      (p) => `• ${p.name}: quedan ${stock[p.id] ?? 0} de 10`
    ).join('\n');

    const msg = `Hola Andrés! 🍪 Reporte de ventas Diletoo (Seriautos La 29):\n\n` +
      `💵 Efectivo en cajón: ${formatCOP(totalEfectivo)} COP\n` +
      `📱 Nequi recibido: ${formatCOP(totalNequi)} COP\n` +
      `💰 Total recaudado: ${formatCOP(totalRecaudado)} COP\n` +
      `📦 Unidades vendidas: ${unidadesVendidas} alfajores\n` +
      `🍴 Consumo / degustación: ${unidadesConsumidas} alfajores\n\n` +
      `Inventario en vitrina (${totalStockDisponible} de 30 disponibles):\n${breakdownStock}`;

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Filtrado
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
            {/* Indicadores rápidos de caja separada */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold mr-1">
              <span className="px-2.5 py-1 bg-neutral-100 border border-neutral-200 rounded-full text-neutral-800" title="Dinero físico en cajón">
                💵 {formatCOP(totalEfectivo)}
              </span>
              <span className="px-2.5 py-1 bg-purple-50 border border-purple-200 text-purple-900 rounded-full" title="Dinero digital en Nequi">
                📱 {formatCOP(totalNequi)}
              </span>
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
              placeholder="Buscar sabor o ingrediente..."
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
        {/* PESTAÑA 1: VITRINA / VENTA RÁPIDA */}
        {currentTab === 'vitrina' && (
          <>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200">
              <div>
                <p className="text-xs uppercase tracking-wider font-semibold text-neutral-400">
                  Punto de Venta · Seriautos La 29
                </p>
                <p className="text-sm text-neutral-700 mt-0.5 font-medium">
                  Toca el método de pago para registrar la venta o marca consumo
                </p>
              </div>

              {/* Mini resumen en móvil */}
              <div className="flex sm:hidden items-center gap-2 text-xs font-semibold">
                <span className="px-2.5 py-1 bg-neutral-100 border border-neutral-200 rounded-md">
                  💵 Cajón: {formatCOP(totalEfectivo)}
                </span>
                <span className="px-2.5 py-1 bg-purple-50 border border-purple-200 text-purple-900 rounded-md">
                  📱 Nequi: {formatCOP(totalNequi)}
                </span>
              </div>
            </div>

            {/* Grid Minimalista (1 col móvil, 2 col tablet, 3 col desktop) */}
            <section id="product-grid" className="minimal-grid">
              {filteredProducts.map((product) => {
                const available = stock[product.id] ?? 0;
                const isOut = available <= 0;
                const gallery = product.images && product.images.length > 0 ? product.images : [product.image];
                const hasMultiple = gallery.length > 1;

                return (
                  <article key={product.id} className="item-card">
                    {/* Foto con click para modal */}
                    <div 
                      className="item-photo-wrap"
                      onClick={() => {
                        setActiveModalProduct(product);
                        setActiveThumbIdx(0);
                      }}
                      title="Toca para ver fotos grandes y detalles"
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

                      {/* Badge en vivo de unidades restantes */}
                      <span className={`stock-badge-live ${isOut ? 'text-red-700 border-red-200' : ''}`}>
                        {isOut ? 'Agotado' : `Quedan ${available} de 10`}
                      </span>
                    </div>

                    {/* Metadata del sabor */}
                    <div 
                      className="item-info"
                      onClick={() => {
                        setActiveModalProduct(product);
                        setActiveThumbIdx(0);
                      }}
                    >
                      <h2 className="item-name">{product.name}</h2>
                      <p className="item-meta">{product.notes}</p>
                      <p className="item-price">{formatCOP(product.price)} COP</p>
                    </div>

                    {/* Botones de acción directa para no cruzar cajas */}
                    <div className="card-action-grid">
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'efectivo')}
                        className="btn-pay-cash"
                        title="Cobrar en billetes/monedas físicos"
                      >
                        💵 Efectivo
                      </button>
                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => handleRegister(product, 'nequi')}
                        className="btn-pay-nequi"
                        title="Cobrar por transferencia a Nequi"
                      >
                        📱 Nequi
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => handleRegister(product, 'consumido')}
                      className="btn-consume-subtle"
                      title="Registrar degustación o consumo propio ($0 en caja)"
                    >
                      🍴 Consumido / Degustación ($0)
                    </button>
                  </article>
                );
              })}
            </section>
          </>
        )}

        {/* PESTAÑA 2: CUADRE DE CAJA & MÉTODOS */}
        {currentTab === 'caja' && (
          <section className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Cuadre de Cajas Separadas</h2>
              <p className="text-xs text-neutral-500 mt-1">
                Verifica lo que debes tener en el cajón físico y en tu celular sin cruzar cuentas.
              </p>
            </div>

            {/* Strip de métricas de dinero */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
                <span className="text-[11px] uppercase tracking-wider font-bold text-neutral-500 block">
                  💵 Efectivo en Cajón
                </span>
                <span className="text-2xl font-black text-neutral-900 mt-1 block">
                  {formatCOP(totalEfectivo)}
                </span>
                <span className="text-[11px] text-neutral-400 mt-0.5 block">
                  Billetes en físico en la oficina
                </span>
              </div>

              <div className="bg-white border border-purple-200 bg-purple-50/20 rounded-xl p-4 shadow-sm">
                <span className="text-[11px] uppercase tracking-wider font-bold text-purple-800 block">
                  📱 Nequi Digital
                </span>
                <span className="text-2xl font-black text-purple-900 mt-1 block">
                  {formatCOP(totalNequi)}
                </span>
                <span className="text-[11px] text-purple-600 mt-0.5 block">
                  Transferencias en la app
                </span>
              </div>

              <div className="bg-neutral-900 text-white rounded-xl p-4 shadow-sm">
                <span className="text-[11px] uppercase tracking-wider font-bold text-neutral-400 block">
                  💰 Total Ventas
                </span>
                <span className="text-2xl font-black text-white mt-1 block">
                  {formatCOP(totalRecaudado)}
                </span>
                <span className="text-[11px] text-neutral-400 mt-0.5 block">
                  {unidadesVendidas} alfajores vendidos
                </span>
              </div>
            </div>

            {/* Métricas de Inventario y Consumo */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-4 text-xs">
              <div>
                <span className="text-neutral-500 block">Caja Original:</span>
                <strong className="text-neutral-900 font-bold text-sm">30 unidades</strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Vendidos:</span>
                <strong className="text-neutral-900 font-bold text-sm">{unidadesVendidas} unidades</strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Consumidos:</span>
                <strong className="text-amber-800 font-bold text-sm">{unidadesConsumidas} unidades</strong>
              </div>
              <div>
                <span className="text-neutral-500 block">Quedan en Vitrina:</span>
                <strong className="text-neutral-900 font-bold text-sm">{totalStockDisponible} unidades</strong>
              </div>
            </div>

            {/* Botones de acción */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={handleWhatsApp}
                className="w-full h-12 bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                📲 Enviar reporte completo a Andrés por WhatsApp
              </button>

              <button
                type="button"
                onClick={handleResetInitial}
                className="w-full h-9 border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-500 text-xs font-medium rounded-lg transition-colors"
              >
                Reiniciar caja a 10 unidades de cada sabor
              </button>
            </div>
          </section>
        )}

        {/* PESTAÑA 3: HISTORIAL DE MOVIMIENTOS */}
        {currentTab === 'historial' && (
          <section className="max-w-2xl mx-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Historial de Transacciones</h2>
                <p className="text-xs text-neutral-500">Últimos movimientos registrados en el taller.</p>
              </div>
              <span className="text-xs font-semibold text-neutral-400">{transactions.length} registros</span>
            </div>

            {transactions.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-neutral-200 rounded-xl">
                <p className="text-sm font-medium text-neutral-500">No hay ventas ni consumos registrados aún.</p>
                <p className="text-xs text-neutral-400 mt-1">Registra tu primer movimiento desde la pestaña Vitrina.</p>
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
                      <div className="flex items-center gap-3">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                          isConsumed ? 'bg-amber-100 text-amber-800' : isCash ? 'bg-neutral-100 text-neutral-900' : 'bg-purple-100 text-purple-900'
                        }`}>
                          {isConsumed ? '🍴' : isCash ? '💵' : '📱'}
                        </span>
                        <div>
                          <strong className="font-semibold text-neutral-900 block text-sm">{tx.productName}</strong>
                          <span className="text-[11px] text-neutral-400">
                            {isConsumed ? 'Consumo / Degustación' : isCash ? 'Pago en Efectivo' : 'Pago por Nequi'} · {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`font-bold text-sm ${isConsumed ? 'text-neutral-400' : 'text-neutral-900'}`}>
                          {isConsumed ? '$0' : `+${formatCOP(tx.amount)}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUndo(tx.id)}
                          className="text-xs text-neutral-400 hover:text-red-600 underline font-medium"
                          title="Anular y devolver 1 unidad al stock"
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

      {/* TOAST DE CONFIRMACIÓN CON DESHACER */}
      {toastMsg && (
        <div id="undo-toast" className="minimal-toast" role="status">
          <span id="toast-msg">{toastMsg}</span>
          <button type="button" onClick={() => handleUndo()} className="toast-undo">
            Deshacer
          </button>
        </div>
      )}

      {/* MODAL / SHEET DE DETALLE DE PRODUCTO */}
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
                  <p className="sheet-cat">Diletoo Gourmet</p>
                  <h2 className="sheet-name">{activeModalProduct.name}</h2>
                </div>
                <p className="sheet-price">{formatCOP(activeModalProduct.price)} COP</p>
              </div>

              <div className="sheet-meta-list">
                <div className="meta-row">
                  <span>Stock en taller</span>
                  <strong>{stock[activeModalProduct.id] ?? 0} disponibles de 10</strong>
                </div>
                <div className="meta-row">
                  <span>Presentación</span>
                  <strong>{activeModalProduct.colorway}</strong>
                </div>
                <div className="meta-row">
                  <span>Ubicación</span>
                  <strong>{activeModalProduct.storeHint}</strong>
                </div>
              </div>

              <div className="sheet-note-box">
                <p>{activeModalProduct.notes}</p>
              </div>

              {/* Botones de acción dentro del modal */}
              <div className="space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                    onClick={() => handleRegister(activeModalProduct, 'efectivo')}
                    className="btn-pay-cash h-11 text-xs"
                  >
                    💵 Venta en Efectivo ($3.500)
                  </button>
                  <button
                    type="button"
                    disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                    onClick={() => handleRegister(activeModalProduct, 'nequi')}
                    className="btn-pay-nequi h-11 text-xs"
                  >
                    📱 Venta por Nequi ($3.500)
                  </button>
                </div>

                <button
                  type="button"
                  disabled={(stock[activeModalProduct.id] ?? 0) <= 0}
                  onClick={() => handleRegister(activeModalProduct, 'consumido')}
                  className="btn-consume-subtle h-9 text-xs"
                >
                  🍴 Registrar como Consumo / Degustación ($0)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
